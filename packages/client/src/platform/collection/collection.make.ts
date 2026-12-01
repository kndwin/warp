import { Effect, Match, SubscriptionRef } from "effect"
import type { MutationFailed, StatusSchema } from "./collection.schema.ts"

export interface Collection<Row, Create = Row, Patch = Partial<Row>> {
  readonly status: SubscriptionRef.SubscriptionRef<typeof StatusSchema.Type>
  readonly rows: SubscriptionRef.SubscriptionRef<ReadonlyMap<string, Row>>
  readonly get: (key: string) => Row | undefined
  readonly insert: (value: Create) => Effect.Effect<void, MutationFailed>
  readonly update: (key: string, patch: Patch) => Effect.Effect<void, MutationFailed>
  readonly delete: (key: string) => Effect.Effect<void, MutationFailed>
}

export interface Pending<Row> {
  readonly id: number
  readonly key: string
  readonly apply: (row: Row | undefined) => Row | undefined
  txid?: string
}

export interface SyncedChanges<Row> {
  readonly upserts?: Iterable<readonly [string, Row]>
  readonly deletes?: Iterable<string>
  readonly replace?: boolean
}

const isSameRow = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

export const make = <Row>() =>
  Effect.gen(function* () {
    const synced = new Map<string, Row>()
    const visible = new Map<string, Row>()
    let pending: Array<Pending<Row>> = []
    let nextId = 0
    const status = yield* SubscriptionRef.make<typeof StatusSchema.Type>("loading")
    const rows = yield* SubscriptionRef.make<ReadonlyMap<string, Row>>(new Map())

    const recompute = (keys: Iterable<string>) => {
      for (const key of keys) {
        const row = pending.filter((p) => p.key === key).reduce((r, p) => p.apply(r), synced.get(key))
        const previous = visible.get(key)
        if (row === undefined) {
          visible.delete(key)
        } else if (previous === undefined || !isSameRow(previous, row)) {
          visible.set(key, row)
        }
      }
    }
    const publish = Effect.suspend(() => SubscriptionRef.set(rows, new Map(visible)))

    const applySynced = (changes: SyncedChanges<Row>, settles: (p: Pending<Row>) => boolean = () => false) =>
      Effect.suspend(() => {
        const touched = new Set<string>()
        if (changes.replace) {
          for (const key of synced.keys()) {
            touched.add(key)
          }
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
        for (const p of pending.filter(settles)) {
          touched.add(p.key)
        }
        pending = pending.filter((p) => !settles(p))
        recompute(touched)
        return publish
      })

    const addPending = (key: string, apply: Pending<Row>["apply"]) =>
      Effect.suspend(() => {
        const p: Pending<Row> = { id: nextId++, key, apply }
        pending.push(p)
        recompute([key])
        return Effect.as(publish, p)
      })

    const dropPending = (p: Pending<Row>) =>
      Effect.suspend(() => {
        pending = pending.filter((x) => x !== p)
        recompute([p.key])
        return publish
      })

    const findPending = (key: string, apply: Pending<Row>["apply"]) =>
      Match.value(pending.find((x) => x.key === key && x.apply === apply)).pipe(
        Match.when(undefined, () => Effect.void),
        Match.orElse(dropPending)
      )

    return {
      status,
      rows,
      get: (key: string) => visible.get(key),
      synced: (): ReadonlyArray<readonly [string, Row]> => [...synced.entries()],
      applySynced,
      addPending,
      dropPending,
      dropPendingFor: findPending
    }
  })

export type Core<Row> = Effect.Success<ReturnType<typeof make<Row>>>
