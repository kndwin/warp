import { type Mutation, type MutationResult, ShapeMessageSchema } from "@warp/schema/ProtocolSchema"
import type * as Shape from "@warp/schema/Shape"
import type * as Table from "@warp/schema/Table"
import {
  Context,
  Deferred,
  type Duration,
  Effect,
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
import * as CollectionCore from "../../platform/collection/collection.make.ts"
import type { Collection } from "../../platform/collection/collection.make.ts"
import { MutationFailed } from "../../platform/collection/collection.schema.ts"
import * as DurableStream from "../../platform/durable-stream/durable-stream.make.ts"
import type { Batch } from "../../platform/durable-stream/durable-stream.schema.ts"
import type { Snapshot } from "../../platform/store/store.schema.ts"
import { CollectionStore } from "../../platform/store/store.service.ts"
import { WarpClient } from "../../platform/warp-client/warp-client.service.ts"

type Create<S extends Shape.Any> = S["table"]["model"]["jsonCreate"]["Type"]

const reasonOf = (e: unknown) =>
  Match.value(e).pipe(
    Match.when(
      (u: unknown) => Predicate.hasProperty(u, "reason"),
      (u) => String((u as { readonly reason: unknown }).reason)
    ),
    Match.orElse((u) => String((u as { readonly message?: unknown }).message))
  )

export interface Definition<S extends Shape.Any, R = never> {
  readonly shape: S
  readonly settleTimeout?: Duration.Input
  readonly persist?: { readonly key: (params: Shape.Params<S>) => string }
  readonly onInsert?: (args: {
    readonly row: Create<S>
    readonly params: Shape.Params<S>
  }) => Effect.Effect<MutationResult, unknown, R>
  readonly onUpdate?: (args: {
    readonly key: string
    readonly patch: Partial<Shape.Row<S>>
    readonly params: Shape.Params<S>
  }) => Effect.Effect<MutationResult, unknown, R>
  readonly onDelete?: (args: {
    readonly key: string
    readonly params: Shape.Params<S>
  }) => Effect.Effect<MutationResult, unknown, R>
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
    const { api } = yield* WarpClient
    const core = yield* CollectionCore.make<Row>()
    const context = yield* Effect.context<R>()
    const table: Table.Any = shape.table
    const decodeRow = Schema.decodeUnknownEffect(shape.row) as (u: unknown) => Effect.Effect<Row, Schema.SchemaError>
    const decodeMessage = Schema.decodeUnknownEffect(ShapeMessageSchema)
    const seen = new Set<string>()
    const waiting = new Map<string, Deferred.Deferred<void>>()

    const store = Option.flatMap(yield* Effect.serviceOption(CollectionStore), (s) =>
      Option.map(Option.fromNullishOr(definition.persist), (p) => ({ store: s, key: p.key(params) }))
    )
    const encodeRow = Schema.encodeEffect(shape.row) as (row: Row) => Effect.Effect<unknown, Schema.SchemaError>
    const payload = (yield* (
      Schema.encodeEffect(shape.params)(params) as Effect.Effect<unknown, Schema.SchemaError>
    ).pipe(Effect.orDie)) as Record<string, unknown>
    const cached = yield* Option.match(store, {
      onNone: () => Effect.succeed(Option.none<Snapshot>()),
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

    const applyBatch = (batch: Batch) =>
      Effect.gen(function* () {
        const upserts: Array<readonly [string, Row]> = []
        const deletes: Array<string> = []
        const txids = new Set<string>()
        for (const raw of batch.messages) {
          const m = yield* decodeMessage(raw)
          switch (m._tag) {
            case "insert":
            case "update":
              upserts.push([m.key, yield* decodeRow(m.value)])
              if (m.txid) {
                txids.add(m.txid)
              }
              break
            case "delete":
              deletes.push(m.key)
              txids.add(m.txid)
              break
            case "control":
              break
          }
        }
        const replace = replaceNext
        replaceNext = false
        yield* core.applySynced({ upserts, deletes, replace }, (p) => p.txid !== undefined && txids.has(p.txid))
        for (const txid of txids) {
          seen.add(txid)
          const d = waiting.get(txid)
          if (d) {
            yield* Deferred.succeed(d, undefined)
          }
        }
        offset = batch.offset
        yield* persist
        if (batch.upToDate) {
          yield* SubscriptionRef.set(core.status, "ready")
        }
      })

    const sync = Effect.gen(function* () {
      const { streamUrl } = yield* api.warp.resolveShape({ params: { name: shape.name }, payload })
      if (streamUrl !== source) {
        source = streamUrl
        offset = "-1"
        replaceNext = true
      }
      yield* Stream.suspend(() => DurableStream.make(streamUrl, { offset })).pipe(Stream.runForEach(applyBatch))
    })

    yield* sync.pipe(
      Effect.tapError(() =>
        SubscriptionRef.update(core.status, (status) =>
          Match.value(status).pipe(
            Match.when("loading", () => "error" as const),
            Match.orElse((other) => other)
          )
        )
      ),
      Effect.retry(Schedule.spaced("500 millis")),
      Effect.forkScoped
    )

    const awaitTxid = (txid: string) =>
      Effect.gen(function* () {
        const d = yield* Deferred.make<void>()
        waiting.set(txid, d)
        yield* Deferred.await(d).pipe(
          Effect.timeoutOrElse({
            duration: definition.settleTimeout ?? 10_000,
            orElse: () => Effect.fail(new MutationFailed({ reason: `no change for txid ${txid}` }))
          }),
          Effect.ensuring(Effect.sync(() => waiting.delete(txid)))
        )
      })

    const send = (mutation: Mutation) => api.warp.mutate({ payload: { mutations: [mutation] } })

    const write = (
      key: string,
      handler: Effect.Effect<MutationResult, unknown, R>,
      apply: (row: Row | undefined) => Row | undefined
    ) =>
      Effect.gen(function* () {
        const p = yield* core.addPending(key, apply)
        const result = yield* handler.pipe(
          Effect.provideContext(context),
          Effect.mapError((e) => new MutationFailed({ reason: reasonOf(e) }))
        )
        p.txid = result.txid
        if (seen.has(result.txid)) {
          return yield* core.dropPending(p)
        }
        yield* awaitTxid(result.txid)
      }).pipe(Effect.tapError(() => core.dropPendingFor(key, apply)))

    const project = (value: Record<string, unknown>) =>
      Object.fromEntries(shape.columns.map((c: string) => [c, value[c]])) as Row

    return {
      status: core.status,
      rows: core.rows,
      get: core.get,
      insert: (row) => {
        const record = row as Record<string, unknown>
        const local = project(record)
        const handler =
          definition.onInsert?.({ row, params }) ?? send({ _tag: "insert", table: table.name, value: row })
        return write(String(record[table.primaryKey]), handler, () => local)
      },
      update: (key, patch) => {
        const handler =
          definition.onUpdate?.({ key, patch, params }) ?? send({ _tag: "update", table: table.name, key, patch })
        return write(key, handler, (row) => {
          if (row === undefined) {
            return undefined
          }
          return { ...row, ...patch }
        })
      },
      delete: (key) => {
        const handler = definition.onDelete?.({ key, params }) ?? send({ _tag: "delete", table: table.name, key })
        return write(key, handler, () => undefined)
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
