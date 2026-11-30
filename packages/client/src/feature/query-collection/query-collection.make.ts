import type * as Shape from "@warp/schema/shape"
import { Context, type Duration, Effect, Exit, Layer, Match, Option, Schedule, Schema, SubscriptionRef } from "effect"
import type { Scope } from "effect"
import * as CollectionCore from "../../platform/collection/collection.make.ts"
import type { Collection, SyncedChanges } from "../../platform/collection/collection.make.ts"
import { MutationFailed } from "../../platform/collection/collection.schema.ts"
import { CollectionStore } from "../../platform/store/store.service.ts"
import { WarpClient } from "../../platform/warp-client/warp-client.service.ts"

export interface Definition<S extends Shape.Any, R> {
  readonly shape: S
  readonly fetch?: (params: Shape.Params<S>) => Effect.Effect<ReadonlyArray<Shape.Row<S>>, unknown, R>
  readonly refetchInterval?: Duration.Input
  readonly persist?: { readonly key: (params: Shape.Params<S>) => string }
  readonly onUpdate?: (args: {
    readonly key: string
    readonly patch: Partial<Shape.Row<S>>
    readonly params: Shape.Params<S>
  }) => Effect.Effect<Shape.Row<S>, unknown, R>
  readonly onInsert?: (args: {
    readonly row: Shape.Row<S>
    readonly params: Shape.Params<S>
  }) => Effect.Effect<Shape.Row<S>, unknown, R>
  readonly onDelete?: (args: {
    readonly key: string
    readonly params: Shape.Params<S>
  }) => Effect.Effect<void, unknown, R>
}

export interface QueryCollection<Row> extends Collection<Row> {
  readonly refetch: Effect.Effect<void>
}

export const makeDefinition = <S extends Shape.Any, R = never>(definition: Definition<S, R>) => definition

const merged = <Row>(row: Row | undefined, patch: Partial<Row>): Row | undefined => {
  if (row === undefined) {
    return undefined
  }
  return { ...row, ...patch }
}

export const make = <S extends Shape.Any, R = never>(
  definition: Definition<S, R>,
  params: Shape.Params<S>
): Effect.Effect<QueryCollection<Shape.Row<S>>, never, R | Scope.Scope> =>
  Effect.gen(function* () {
    type Row = Shape.Row<S>
    const shape = definition.shape
    const getKey = (row: Row) => String(row[shape.key])
    const decodeRow = Schema.decodeUnknownEffect(shape.row) as (u: unknown) => Effect.Effect<Row, Schema.SchemaError>
    const encodeRow = Schema.encodeEffect(shape.row) as (row: Row) => Effect.Effect<unknown, Schema.SchemaError>
    const warp = yield* Effect.serviceOption(WarpClient)
    const fromWarp = Effect.gen(function* () {
      const { api } = yield* Effect.fromOption(warp).pipe(
        Effect.mapError(
          () => new MutationFailed({ reason: "a shape-backed query collection without fetch needs WarpClient" })
        )
      )
      const payload = yield* Schema.encodeEffect(shape.params)(params) as Effect.Effect<object, Schema.SchemaError>
      const rows = yield* api.warp.readShape({
        params: { name: shape.name },
        payload: Object.fromEntries(Object.entries(payload))
      })
      return yield* Effect.forEach(rows, decodeRow)
    })
    const load: Effect.Effect<ReadonlyArray<Row>, unknown, R> = Option.match(Option.fromNullishOr(definition.fetch), {
      onNone: () => fromWarp,
      onSome: (f) => f(params)
    })
    const core = yield* CollectionCore.make<Row>()
    const context = yield* Effect.context<R>()
    let writeEpoch = 0
    const store = yield* Effect.serviceOption(CollectionStore)
    const persistence = Option.flatMap(store, (s) =>
      Option.map(Option.fromNullishOr(definition.persist), (p) => ({
        store: s,
        key: `query:${p.key(params)}`,
        decode: decodeRow,
        encode: encodeRow
      }))
    )

    if (Option.isSome(persistence)) {
      const { store: s, key, decode } = persistence.value
      const cached = yield* s.load(key)
      if (Option.isSome(cached)) {
        const rows: Array<readonly [string, Row]> = []
        for (const [rowKey, value] of cached.value.rows) {
          const row = yield* decode(value).pipe(Effect.option)
          if (Option.isSome(row)) {
            rows.push([rowKey, row.value])
          }
        }
        yield* core.applySynced({ upserts: rows })
        yield* SubscriptionRef.set(core.status, "cached")
      }
    }

    const persist = Option.match(persistence, {
      onNone: () => Effect.void,
      onSome: ({ store: s, key, encode }) =>
        Effect.gen(function* () {
          const rows: Array<readonly [string, unknown]> = []
          for (const [rowKey, row] of core.synced()) {
            rows.push([rowKey, yield* encode(row)])
          }
          yield* s.save(key, { source: key, offset: null, rows })
        }).pipe(Effect.catchCause(() => Effect.void))
    })

    const refetch = Effect.gen(function* () {
      const epoch = writeEpoch
      const rows = yield* load
      if (epoch !== writeEpoch) {
        return
      }
      yield* core.applySynced({ replace: true, upserts: rows.map((r) => [getKey(r), r] as const) })
      yield* persist
      yield* SubscriptionRef.set(core.status, "ready")
    }).pipe(
      Effect.catchCause(() =>
        SubscriptionRef.update(core.status, (status) =>
          Match.value(status).pipe(
            Match.when("cached", () => "cached" as const),
            Match.orElse(() => "error" as const)
          )
        )
      ),
      Effect.provideContext(context)
    )

    yield* refetch
    if (definition.refetchInterval !== undefined) {
      const interval = definition.refetchInterval
      yield* refetch.pipe(Effect.delay(interval), Effect.repeat(Schedule.spaced(interval)), Effect.forkScoped)
    }

    const write = <A>(
      key: string,
      apply: (row: Row | undefined) => Row | undefined,
      handler: Effect.Effect<A, unknown, R> | undefined,
      settle: (a: A) => SyncedChanges<Row>
    ) =>
      Effect.gen(function* () {
        if (handler === undefined) {
          return yield* new MutationFailed({ reason: "no handler for this write" })
        }
        const p = yield* core.addPending(key, apply)
        return yield* Effect.gen(function* () {
          const result = yield* handler.pipe(
            Effect.provideContext(context),
            Effect.catchCause((cause) => Effect.fail(new MutationFailed({ reason: String(cause) })))
          )
          writeEpoch++
          yield* core.applySynced(settle(result), (x) => x === p)
          yield* persist
        }).pipe(
          Effect.onExit((exit) =>
            Exit.match(exit, {
              onSuccess: () => Effect.void,
              onFailure: () => core.dropPending(p)
            })
          )
        )
      })

    return {
      status: core.status,
      rows: core.rows,
      get: core.get,
      refetch,
      update: (key, patch) =>
        write(
          key,
          (row) => merged(row, patch),
          definition.onUpdate?.({ key, patch, params }),
          (row) => ({ upserts: [[getKey(row), row]] })
        ),
      insert: (row) =>
        write(
          getKey(row),
          () => row,
          definition.onInsert?.({ row, params }),
          (saved) => ({ upserts: [[getKey(saved), saved]] })
        ),
      delete: (key) =>
        write(
          key,
          () => undefined,
          definition.onDelete?.({ key, params }),
          () => ({ deletes: [key] })
        )
    }
  })

export type Opened<S extends Shape.Any> = QueryCollection<Shape.Row<S>> & { readonly params: Shape.Params<S> }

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
