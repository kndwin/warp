import { Context, Effect, Layer } from "effect"
import type { SqlError } from "effect/sql"
import * as MysqlChangeFeed from "../mysql-change-feed/mysql-change-feed.make.ts"
import * as PostgresChangeFeed from "../postgres-change-feed/postgres-change-feed.make.ts"
import * as SqliteChangeFeed from "../sqlite-change-feed/sqlite-change-feed.make.ts"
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
  }
>()("@warp/server/change-feed") {
  static readonly postgres = Layer.effect(ChangeFeed, Effect.map(PostgresChangeFeed.make(), ChangeFeed.of))
  static readonly sqlite = Layer.effect(ChangeFeed, Effect.map(SqliteChangeFeed.make(), ChangeFeed.of))
  static readonly mysql = Layer.effect(ChangeFeed, Effect.map(MysqlChangeFeed.make(), ChangeFeed.of))
}
