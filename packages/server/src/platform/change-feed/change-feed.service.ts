import { Context, Effect, Layer } from "effect"
import { SqlClient, type SqlError } from "effect/sql"
import * as MysqlChangeFeed from "../mysql-change-feed/mysql-change-feed.make.ts"
import * as PostgresChangeFeed from "../postgres-change-feed/postgres-change-feed.make.ts"
import * as SqliteChangeFeed from "../sqlite-change-feed/sqlite-change-feed.make.ts"
import { type CaptureStrategy, defaultCapture } from "../capture-strategy/capture-strategy.constant.ts"
import * as Capture from "../capture-strategy/capture-strategy.make.ts"
import type { ChangeSchema } from "./change-feed.schema.ts"

export class ChangeFeed extends Context.Service<
  ChangeFeed,
  {
    readonly install: (tables: ReadonlyArray<string>) => Effect.Effect<void, SqlError.SqlError>
    readonly readAfter: (position: number) => Effect.Effect<ReadonlyArray<typeof ChangeSchema.Type>, SqlError.SqlError>
    readonly snapshot: <A, Err, R>(
      read: Effect.Effect<A, Err, R>
    ) => Effect.Effect<{ readonly position: number; readonly value: A }, Err | SqlError.SqlError, R>
    readonly write: <A, Err, R>(
      write: Effect.Effect<A, Err, R>
    ) => Effect.Effect<{ readonly txid: string; readonly value: A }, Err | SqlError.SqlError, R>
    readonly follow: <R>(step: Effect.Effect<boolean, never, R>) => Effect.Effect<never, never, R>
  }
>()("@warp/server/change-feed") {
  static readonly layer = (options?: { readonly capture?: CaptureStrategy }) =>
    Layer.effect(
      ChangeFeed,
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        const feed = yield* sql.onDialectOrElse({
          pg: PostgresChangeFeed.make,
          mysql: MysqlChangeFeed.make,
          sqlite: SqliteChangeFeed.make,
          orElse: () => Effect.die(new Error("ChangeFeed runs on Postgres, MySQL or SQLite"))
        })
        const capture = yield* Capture.make(options?.capture ?? defaultCapture)
        return ChangeFeed.of({
          ...feed,
          write: (effect) => Effect.tap(feed.write(effect), () => capture.wake),
          follow: capture.follow
        })
      })
    )
}
