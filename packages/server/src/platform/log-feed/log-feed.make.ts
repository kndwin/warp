import { Effect, Schedule } from "effect"
import { SqlClient } from "effect/sql"
import type { ChangeSchema } from "../change-feed/change-feed.schema.ts"
import * as CaptureLoop from "../capture-loop/capture-loop.make.ts"

const pageSize = 1000

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const loop = yield* CaptureLoop.make(Schedule.spaced("1 second"))
    const entries: Array<{ readonly change: typeof ChangeSchema.Type; readonly tx: number }> = []
    let head = 0
    let tx = 0

    const push = (changes: ReadonlyArray<Omit<typeof ChangeSchema.Type, "id">>) =>
      Effect.suspend(() => {
        if (changes.length === 0) {
          return Effect.void
        }
        tx++
        for (const change of changes) {
          head++
          entries.push({ change: { ...change, id: head }, tx })
        }
        return loop.wake
      })

    const release = (position: number) =>
      Effect.sync(() => {
        let drop = 0
        while (drop < entries.length && (entries[drop]?.change.id ?? 0) <= position) {
          drop++
        }
        entries.splice(0, drop)
      })

    const readAfter = (position: number) =>
      Effect.sync(() => {
        const after = entries.filter((entry) => entry.change.id > position)
        let end = Math.min(after.length, pageSize)
        const lastTx = after[end - 1]?.tx
        while (end < after.length && after[end]?.tx === lastTx) {
          end++
        }
        return after.slice(0, end).map((entry) => entry.change)
      })

    const snapshot = <A, E, R>(read: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const position = head
        return { position, value: yield* read }
      }).pipe(sql.withTransaction)

    return { push, release, readAfter, snapshot, follow: loop.follow, watch: () => Effect.void }
  })
