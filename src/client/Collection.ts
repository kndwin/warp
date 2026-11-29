/**
 * What every collection exposes, whatever keeps it in sync.
 *
 * Rows are two layers: `synced` (what the server said) and `pending`
 * (optimistic writes not yet settled). Reads see pending applied on top.
 * Settling or rolling back a write only removes its pending entry.
 */
import { Effect, Schema, SubscriptionRef } from "effect"

export type Status = "loading" | "ready" | "error"

export class MutationFailed extends Schema.TaggedError<MutationFailed>()("MutationFailed", {
  reason: Schema.String
}) {}

export interface Collection<Row, Create = Row, Patch = Partial<Row>> {
  readonly status: SubscriptionRef.SubscriptionRef<Status>
  /** Visible rows by key (synced ⊕ pending). Unchanged rows keep their identity. */
  readonly rows: SubscriptionRef.SubscriptionRef<ReadonlyMap<string, Row>>
  /** Synchronous read of the visible row. */
  readonly get: (key: string) => Row | undefined
  /** Each write applies locally at once and succeeds when the server's change settles it. */
  readonly insert: (value: Create) => Effect.Effect<void, MutationFailed>
  readonly update: (key: string, patch: Patch) => Effect.Effect<void, MutationFailed>
  readonly delete: (key: string) => Effect.Effect<void, MutationFailed>
}

export interface Pending<Row> {
  readonly id: number
  readonly key: string
  readonly apply: (row: Row | undefined) => Row | undefined
  /** Set once the server has accepted the write (durable-stream collections). */
  txid?: string
}

const sameRow = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** The shared engine behind every collection type. */
export const makeCore = <Row>() =>
  Effect.gen(function*() {
    const synced = new Map<string, Row>()
    const visible = new Map<string, Row>()
    let pending: Array<Pending<Row>> = []
    let nextId = 0
    const status = yield* SubscriptionRef.make<Status>("loading")
    const rows = yield* SubscriptionRef.make<ReadonlyMap<string, Row>>(new Map())

    const recompute = (keys: Iterable<string>) => {
      for (const key of keys) {
        let row = synced.get(key)
        for (const p of pending) if (p.key === key) row = p.apply(row)
        const prev = visible.get(key)
        if (row === undefined) visible.delete(key)
        else visible.set(key, prev !== undefined && sameRow(prev, row) ? prev : row)
      }
    }
    const publish = Effect.suspend(() => SubscriptionRef.set(rows, new Map(visible)))

    return {
      status,
      rows,
      pending: () => pending,
      get: (key: string) => visible.get(key),

      /** Apply server changes and drop the pending writes they settle, in one publish. */
      applySynced: (
        changes: {
          readonly upserts?: Iterable<readonly [string, Row]>
          readonly deletes?: Iterable<string>
          /** Replace everything not in `upserts` (query refetch). */
          readonly replace?: boolean
        },
        settles: (p: Pending<Row>) => boolean = () => false
      ) =>
        Effect.suspend(() => {
          const touched = new Set<string>()
          if (changes.replace) {
            for (const key of synced.keys()) touched.add(key)
            synced.clear()
          }
          for (const [key, row] of changes.upserts ?? []) {
            synced.set(key, row)
            touched.add(key)
          }
          for (const key of changes.deletes ?? []) {
            synced.delete(key)
            touched.add(key)
          }
          const settled = pending.filter(settles)
          pending = pending.filter((p) => !settles(p))
          for (const p of settled) touched.add(p.key)
          recompute(touched)
          return publish
        }),

      addPending: (key: string, apply: Pending<Row>["apply"]) =>
        Effect.suspend(() => {
          const p: Pending<Row> = { id: nextId++, key, apply }
          pending.push(p)
          recompute([key])
          return Effect.as(publish, p)
        }),

      /** Roll back (or settle without server data). */
      dropPending: (p: Pending<Row>) =>
        Effect.suspend(() => {
          pending = pending.filter((x) => x !== p)
          recompute([p.key])
          return publish
        })
    }
  })

export type Core<Row> = Effect.Success<ReturnType<typeof makeCore<Row>>>
