import { type MutationSchema as WireMutationSchema, ShapeMessageSchema } from "@warp/schema/protocol-schema"
import type * as Shape from "@warp/schema/shape"
import {
  Context,
  Deferred,
  type Duration,
  Effect,
  Exit,
  Layer,
  Match,
  Option,
  Predicate,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef
} from "effect"
import type { Scope } from "effect"
import type { HttpClient } from "effect/http"
import { Change, Mutation } from "../../platform/change/change.constant.ts"
import { isChangeOf } from "../../platform/change/change.pure.predicate.ts"
import * as CollectionCore from "../../platform/collection/collection.make.ts"
import type { Collection } from "../../platform/collection/collection.make.ts"
import { MutationFailed } from "../../platform/collection/collection.schema.ts"
import { SettleStrategy } from "../../platform/settle/settle.constant.ts"
import * as DurableStream from "../../platform/durable-stream/durable-stream.make.ts"
import type { BatchSchema } from "../../platform/durable-stream/durable-stream.schema.ts"
import type { SnapshotSchema } from "../../platform/store/store.schema.ts"
import { CollectionStore } from "../../platform/store/store.service.ts"
import { WarpClient } from "../../platform/warp-client/warp-client.service.ts"

type Create<S extends Shape.Any> = Shape.Row<S>

const reasonOf = (e: unknown) =>
  Match.value(e).pipe(
    Match.when(
      (u: unknown) => Predicate.hasProperty(u, "reason"),
      (u) => String((u as { readonly reason: unknown }).reason)
    ),
    Match.orElse((u) => String((u as { readonly message?: unknown }).message))
  )

const fieldOf = (value: unknown, field: string): unknown =>
  Match.value(value).pipe(
    Match.when(Predicate.hasProperty(field), (record) => record[field]),
    Match.orElse(() => undefined)
  )

const ParamsPayloadSchema = Schema.Record(Schema.String, Schema.Unknown)

type Settle<S extends Shape.Any> = SettleStrategy<Shape.Row<S>, Create<S>>

export interface Definition<S extends Shape.Any, R = never> {
  readonly shape: S
  readonly settleTimeout?: Duration.Input
  readonly persist?: { readonly key: (params: Shape.Params<S>) => string }
  readonly onInsert?: (args: {
    readonly row: Create<S>
    readonly params: Shape.Params<S>
    readonly mutation: Mutation<Shape.Row<S>, Create<S>>
  }) => Effect.Effect<Settle<S>, unknown, R>
  readonly onUpdate?: (args: {
    readonly key: string
    readonly patch: Partial<Shape.Row<S>>
    readonly params: Shape.Params<S>
    readonly mutation: Mutation<Shape.Row<S>, Create<S>>
  }) => Effect.Effect<Settle<S>, unknown, R>
  readonly onDelete?: (args: {
    readonly key: string
    readonly params: Shape.Params<S>
    readonly mutation: Mutation<Shape.Row<S>, Create<S>>
  }) => Effect.Effect<Settle<S>, unknown, R>
}

export const makeDefinition = <S extends Shape.Any, R = never>(definition: Definition<S, R>) => definition

export const make = <S extends Shape.Any, R = never>(
  definition: Definition<S, R>,
  params: Shape.Params<S>
): Effect.Effect<
  Collection<Shape.Row<S>, Create<S>, Partial<Shape.Row<S>>>,
  never,
  WarpClient | HttpClient.HttpClient | Scope.Scope | R
> =>
  Effect.gen(function* () {
    type Row = Shape.Row<S>
    const shape = definition.shape
    const { api, resolveUrl } = yield* WarpClient
    const core = yield* CollectionCore.make<Row>()
    const context = yield* Effect.context<R>()
    const columns = Object.keys(shape.row.fields)
    const decodeRow = Schema.decodeUnknownEffect(shape.row) as (u: unknown) => Effect.Effect<Row, Schema.SchemaError>
    const decodeMessage = Schema.decodeUnknownEffect(ShapeMessageSchema)
    const seen = new Set<string>()
    const waiting = new Map<string, Set<Deferred.Deferred<void>>>()
    const history: Array<{ readonly seq: number; readonly change: Change<Row> }> = []
    const matchers = new Set<{
      readonly after: number
      readonly match: (change: Change<Row>) => boolean
      readonly done: Deferred.Deferred<void>
    }>()
    let seq = 0
    let failures = 0

    const remember = (txid: string) => {
      seen.add(txid)
      waiting.delete(txid)
      for (const old of seen) {
        if (seen.size <= 1000) {
          return
        }
        seen.delete(old)
      }
    }

    const store = Option.flatMap(yield* Effect.serviceOption(CollectionStore), (s) =>
      Option.map(Option.fromNullishOr(definition.persist), (p) => ({ store: s, key: p.key(params) }))
    )
    const encodeRow = Schema.encodeEffect(shape.row) as (row: Row) => Effect.Effect<unknown, Schema.SchemaError>
    const payload = yield* (
      Schema.encodeEffect(shape.params)(params) as Effect.Effect<unknown, Schema.SchemaError>
    ).pipe(Effect.flatMap(Schema.decodeUnknownEffect(ParamsPayloadSchema)), Effect.orDie)
    const cached = yield* Option.match(store, {
      onNone: () => Effect.succeed(Option.none<typeof SnapshotSchema.Type>()),
      onSome: ({ store: s, key }) => s.load(`stream:${key}`)
    })
    if (Option.isSome(cached)) {
      const rows: Array<readonly [string, Row]> = []
      for (const [key, value] of cached.value.rows) {
        const row = yield* decodeRow(value).pipe(Effect.option)
        if (Option.isSome(row)) {
          rows.push([key, row.value])
        }
      }
      yield* core.applySynced({ upserts: rows })
      yield* SubscriptionRef.set(core.status, "cached")
    }

    let source = Option.match(cached, { onNone: () => "", onSome: (c) => c.source })
    let offset = Option.match(cached, { onNone: () => "-1", onSome: (c) => c.offset ?? "-1" })
    let replaceNext = false

    const persist = Option.match(store, {
      onNone: () => Effect.void,
      onSome: ({ store: s, key: storeKey }) =>
        Effect.gen(function* () {
          const rows: Array<readonly [string, unknown]> = []
          for (const [key, row] of core.synced()) {
            rows.push([key, yield* encodeRow(row)])
          }
          yield* s.save(`stream:${storeKey}`, { source, offset, rows })
        }).pipe(Effect.catchCause(() => Effect.void))
    })

    const applyBatch = (batch: typeof BatchSchema.Type) =>
      Effect.gen(function* () {
        const upserts: Array<readonly [string, Row]> = []
        const deletes: Array<string> = []
        const changes: Array<Change<Row>> = []
        for (const raw of batch.messages) {
          const m = yield* decodeMessage(raw)
          switch (m._tag) {
            case "insert": {
              const value = yield* decodeRow(m.value)
              upserts.push([m.key, value])
              changes.push(Change.Insert({ key: m.key, value, txid: m.txid }))
              break
            }
            case "update": {
              const value = yield* decodeRow(m.value)
              upserts.push([m.key, value])
              changes.push(Change.Update({ key: m.key, value, txid: m.txid }))
              break
            }
            case "delete":
              deletes.push(m.key)
              changes.push(Change.Delete({ key: m.key, txid: m.txid }))
              break
            case "control":
              if (m.control === "must-refetch") {
                return yield* new MutationFailed({ reason: "the server asked for a refetch" })
              }
              break
          }
        }
        const replace = replaceNext
        replaceNext = false
        yield* core.applySynced({ upserts, deletes, replace })
        for (const change of changes) {
          seq++
          history.push({ seq, change })
          if (change.txid !== null) {
            for (const done of waiting.get(change.txid) ?? []) {
              yield* Deferred.succeed(done, undefined)
            }
            remember(change.txid)
          }
          for (const matcher of matchers) {
            if (seq > matcher.after && matcher.match(change)) {
              yield* Deferred.succeed(matcher.done, undefined)
            }
          }
        }
        history.splice(0, Math.max(0, history.length - 500))
        offset = batch.offset
        failures = 0
        yield* persist
        if (batch.upToDate) {
          yield* SubscriptionRef.set(core.status, "ready")
        }
      })

    const syncLoop = Effect.gen(function* () {
      const resolved = yield* api.warp.resolveShape({ params: { name: shape.name }, payload })
      const streamUrl = resolveUrl(resolved.streamUrl)
      if (streamUrl !== source) {
        source = streamUrl
        offset = "-1"
        replaceNext = true
      }
      yield* Stream.suspend(() => DurableStream.make(streamUrl, { offset })).pipe(
        Stream.runForEach((batch) =>
          applyBatch(batch).pipe(
            Effect.tapError(() =>
              Effect.sync(() => {
                source = ""
              })
            )
          )
        )
      )
    })

    yield* syncLoop.pipe(
      Effect.tapError(() =>
        SubscriptionRef.update(core.status, (status) =>
          Match.value(status).pipe(
            Match.when("loading", () => "error" as const),
            Match.orElse((other) => other)
          )
        ).pipe(
          Effect.andThen(
            Effect.suspend(() => {
              failures++
              return Effect.sleep(Math.min(30_000, 500 * 2 ** failures) - 500)
            })
          )
        )
      ),
      Effect.retry(Schedule.spaced("500 millis")),
      Effect.forkScoped
    )

    const awaitDone = (done: Deferred.Deferred<void>, reason: string) =>
      Deferred.await(done).pipe(
        Effect.timeoutOrElse({
          duration: definition.settleTimeout ?? "15 seconds",
          orElse: () => Effect.logWarning(`the write was accepted but not seen in time: ${reason}`)
        })
      )

    const awaitTxid = (txid: string) =>
      Effect.gen(function* () {
        if (seen.has(txid)) {
          return
        }
        const done = yield* Deferred.make<void>()
        const set = waiting.get(txid) ?? new Set()
        waiting.set(txid, set.add(done))
        yield* awaitDone(done, `no change for txid ${txid}`).pipe(
          Effect.ensuring(
            Effect.sync(() => {
              set.delete(done)
              if (set.size === 0 && waiting.get(txid) === set) {
                waiting.delete(txid)
              }
            })
          )
        )
      })

    const awaitMatch = (after: number, match: (change: Change<Row>) => boolean) =>
      Effect.gen(function* () {
        if (history.some((entry) => entry.seq > after && match(entry.change))) {
          return
        }
        const matcher = { after, match, done: yield* Deferred.make<void>() }
        matchers.add(matcher)
        yield* awaitDone(matcher.done, "no matching change arrived").pipe(
          Effect.ensuring(Effect.sync(() => matchers.delete(matcher)))
        )
      })

    const settle = (after: number, mutation: Mutation<Row, Create<S>>, strategy: Settle<S>) =>
      SettleStrategy.$match(strategy, {
        TransactionId: ({ txid }) => awaitTxid(txid),
        Values: () => awaitMatch(after, (change) => isChangeOf({ mutation, change, by: "values" })),
        Key: () => awaitMatch(after, (change) => isChangeOf({ mutation, change, by: "key" })),
        Match: ({ match }) => awaitMatch(after, (change) => match(change, mutation)),
        Delay: ({ duration }) => Effect.sleep(duration),
        None: () => Effect.void
      })

    const send = (mutation: typeof WireMutationSchema.Type) =>
      api.warp
        .mutate({ payload: { mutations: [mutation] } })
        .pipe(Effect.map(({ txid }): Settle<S> => SettleStrategy.TransactionId({ txid })))

    const write = (
      mutation: Mutation<Row, Create<S>>,
      handler: Effect.Effect<Settle<S>, unknown, R>,
      apply: (row: Row | undefined) => Row | undefined
    ) =>
      Effect.gen(function* () {
        const after = seq
        const p = yield* core.addPending(mutation.key, apply)
        const strategy = yield* handler.pipe(
          Effect.provideContext(context),
          Effect.mapError((e) => new MutationFailed({ reason: reasonOf(e) }))
        )
        yield* settle(after, mutation, strategy)
        yield* core.dropPending(p)
      }).pipe(
        Effect.onExit((exit) =>
          Exit.match(exit, {
            onSuccess: () => Effect.void,
            onFailure: () => core.dropPendingFor(mutation.key, apply)
          })
        )
      )

    const project = (value: unknown) => Object.fromEntries(columns.map((c) => [c, fieldOf(value, c)])) as Row

    return {
      status: core.status,
      rows: core.rows,
      get: core.get,
      insert: (row) => {
        const local = project(row)
        const mutation = Mutation.Insert<Row, Create<S>>({ key: String(fieldOf(row, shape.key)), row })
        const onInsert = definition.onInsert
        const handler = onInsert?.({ row, params, mutation }) ?? send({ _tag: "insert", shape: shape.name, value: row })
        return write(mutation, handler, () => local)
      },
      update: (key, patch) => {
        const mutation = Mutation.Update<Row, Create<S>>({ key, patch })
        const onUpdate = definition.onUpdate
        const handler =
          onUpdate?.({ key, patch, params, mutation }) ?? send({ _tag: "update", shape: shape.name, key, patch })
        return write(mutation, handler, (row) => {
          if (row === undefined) {
            return undefined
          }
          return { ...row, ...patch }
        })
      },
      delete: (key) => {
        const mutation = Mutation.Delete<Row, Create<S>>({ key })
        const onDelete = definition.onDelete
        const handler = onDelete?.({ key, params, mutation }) ?? send({ _tag: "delete", shape: shape.name, key })
        return write(mutation, handler, () => undefined)
      }
    }
  })

export type Opened<S extends Shape.Any> = Collection<Shape.Row<S>, Create<S>, Partial<Shape.Row<S>>> & {
  readonly params: Shape.Params<S>
}

export const Service =
  <Self>() =>
  <const Id extends string, S extends Shape.Any, R = never>(id: Id, definition: Definition<S, R>) => {
    const Tag = Context.Service<Self, Opened<S>>()(id)
    return class extends Tag {
      static readonly definition = definition
      static readonly layer = (params: Shape.Params<S>) =>
        Layer.effect(
          Tag,
          Effect.map(make(definition, params), (collection): Opened<S> => ({ ...collection, params }))
        )
    }
  }
