import { Effect, type Schedule, type Scope } from "effect"
import type { SqlClient, SqlError } from "effect/sql"
import type { ChangeSchema } from "../change-feed/change-feed.schema.ts"
import type { ChangeLogError } from "../change-log/change-log.schema.ts"
import * as CaptureLoop from "../capture-loop/capture-loop.make.ts"
import * as TriggerFeed from "../trigger-feed/trigger-feed.make.ts"

export interface Feed {
  readonly install: (tables: ReadonlyArray<string>) => Effect.Effect<void, SqlError.SqlError>
  readonly watch: (tables: ReadonlyArray<string>) => Effect.Effect<void>
  readonly readAfter: (
    position: number
  ) => Effect.Effect<ReadonlyArray<typeof ChangeSchema.Type>, SqlError.SqlError | ChangeLogError>
  readonly release: (position: number) => Effect.Effect<void, ChangeLogError>
  readonly snapshot: <A, Err, R>(
    read: Effect.Effect<A, Err, R>
  ) => Effect.Effect<{ readonly position: number; readonly value: A }, Err | SqlError.SqlError | ChangeLogError, R>
  readonly write: <A, Err, R>(
    write: Effect.Effect<A, Err, R>
  ) => Effect.Effect<{ readonly txid: string; readonly value: A }, Err | SqlError.SqlError, R>
  readonly follow: <R>(step: Effect.Effect<boolean, never, R>) => Effect.Effect<never, never, R>
}

export interface CaptureStrategy<R = never> {
  readonly _tag: string
  readonly feed: Effect.Effect<Feed, never, SqlClient.SqlClient | Scope.Scope | R>
}

export const Poll = (options: { readonly schedule: Schedule.Schedule<unknown> }): CaptureStrategy => ({
  _tag: "Poll",
  feed: Effect.gen(function* () {
    const feed = yield* TriggerFeed.make()
    const loop = yield* CaptureLoop.make(options.schedule)
    return {
      ...feed,
      write: (effect) => Effect.tap(feed.write(effect), () => loop.wake),
      release: () => Effect.void,
      watch: () => Effect.void,
      follow: loop.follow
    }
  })
})
