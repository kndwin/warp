import { Effect, Schedule } from "effect"
import { SqlClient } from "effect/sql"
import * as CaptureLoop from "../capture-loop/capture-loop.make.ts"
import { ChangeLog } from "../change-log/change-log.service.ts"
import type { CapturedChangeSchema } from "../change-log/change-log.schema.ts"

const pageSize = 1000

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const log = yield* ChangeLog
    const loop = yield* CaptureLoop.make(Schedule.spaced("1 second"))

    const push = (changes: ReadonlyArray<typeof CapturedChangeSchema.Type>) =>
      Effect.suspend(() => {
        if (changes.length === 0) {
          return Effect.void
        }
        return Effect.andThen(log.append(changes), loop.wake)
      })

    const snapshot = <A, E, R>(read: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const position = yield* log.head
        return { position, value: yield* read }
      }).pipe(sql.withTransaction)

    return {
      push,
      release: log.trim,
      readAfter: (position: number) => log.readAfter(position, pageSize),
      snapshot,
      follow: loop.follow,
      watch: () => Effect.void
    }
  })
