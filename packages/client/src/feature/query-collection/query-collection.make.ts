import { type Duration, Effect, Schedule, SubscriptionRef } from "effect"
import type { Scope } from "effect"
import * as CollectionCore from "../../platform/collection/collection.make.ts"
import type { Collection, SyncedChanges } from "../../platform/collection/collection.make.ts"
import { MutationFailed } from "../../platform/collection/collection.schema.ts"

export interface Definition<P, Row, R> {
  readonly getKey: (row: Row) => string
  readonly fetch: (params: P) => Effect.Effect<ReadonlyArray<Row>, unknown, R>
  readonly refetchInterval?: Duration.Input
  readonly onUpdate?: (args: {
    readonly key: string
    readonly patch: Partial<Row>
    readonly params: P
  }) => Effect.Effect<Row, unknown, R>
  readonly onInsert?: (args: { readonly row: Row; readonly params: P }) => Effect.Effect<Row, unknown, R>
  readonly onDelete?: (args: { readonly key: string; readonly params: P }) => Effect.Effect<void, unknown, R>
}

export interface QueryCollection<Row> extends Collection<Row> {
  readonly refetch: Effect.Effect<void>
}

export const makeDefinition = <P, Row, R>(definition: Definition<P, Row, R>) => definition

const merged = <Row>(row: Row | undefined, patch: Partial<Row>): Row | undefined => {
  if (row === undefined) return undefined
  return { ...row, ...patch }
}

export const make = <P, Row, R>(
  definition: Definition<P, Row, R>,
  params: P
): Effect.Effect<QueryCollection<Row>, never, R | Scope.Scope> =>
  Effect.gen(function* () {
    const core = yield* CollectionCore.make<Row>()
    const context = yield* Effect.context<R>()
    let writeEpoch = 0

    const refetch = Effect.gen(function* () {
      const epoch = writeEpoch
      const rows = yield* definition.fetch(params)
      if (epoch !== writeEpoch) return
      yield* core.applySynced({ replace: true, upserts: rows.map((r) => [definition.getKey(r), r] as const) })
      yield* SubscriptionRef.set(core.status, "ready")
    }).pipe(
      Effect.catchCause(() => SubscriptionRef.set(core.status, "error")),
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
        if (handler === undefined) return yield* new MutationFailed({ reason: "no handler for this write" })
        const p = yield* core.addPending(key, apply)
        const result = yield* handler.pipe(
          Effect.provideContext(context),
          Effect.catchCause((cause) =>
            core.dropPending(p).pipe(Effect.andThen(Effect.fail(new MutationFailed({ reason: String(cause) }))))
          )
        )
        writeEpoch++
        yield* core.applySynced(settle(result), (x) => x === p)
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
          (row) => ({ upserts: [[definition.getKey(row), row]] })
        ),
      insert: (row) =>
        write(
          definition.getKey(row),
          () => row,
          definition.onInsert?.({ row, params }),
          (saved) => ({ upserts: [[definition.getKey(saved), saved]] })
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
