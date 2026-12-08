import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import * as MysqlChangeFeed from "../mysql-change-feed/mysql-change-feed.make.ts"
import * as PostgresChangeFeed from "../postgres-change-feed/postgres-change-feed.make.ts"
import * as SqliteChangeFeed from "../sqlite-change-feed/sqlite-change-feed.make.ts"

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    return yield* sql.onDialectOrElse({
      pg: PostgresChangeFeed.make,
      mysql: MysqlChangeFeed.make,
      sqlite: SqliteChangeFeed.make,
      orElse: () => Effect.die(new Error("ChangeFeed runs on Postgres, MySQL or SQLite"))
    })
  })
