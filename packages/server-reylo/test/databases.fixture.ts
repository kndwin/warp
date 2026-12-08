import { MysqlClient } from "@effect/sql-mysql2"
import { PgClient } from "@effect/sql-pg"
import { SqliteClient } from "@effect/sql-sqlite-node"
import { ChangeFeed } from "@warp/server/change-feed"
import { Effect, Layer, Redacted } from "effect"
import { SqlClient } from "effect/sql"

const pgUrl = process.env["WARP_PG_URL"] ?? "postgres://warp@localhost:5433/warp_test"

const mysqlUrl = new URL(process.env["WARP_MYSQL_URL"] ?? "mysql://warp:warp@127.0.0.1:3307/warp_test")

export const databases = [
  {
    name: "SQLite",
    client: SqliteClient.layer({ filename: ":memory:" }) as Layer.Layer<SqlClient.SqlClient, unknown>,
    feed: ChangeFeed.layer(),
    reset: Effect.void,
    create: `CREATE TABLE items (id TEXT PRIMARY KEY, "groupId" TEXT NOT NULL, title TEXT NOT NULL, done BOOLEAN NOT NULL)`
  },
  {
    name: "Postgres",
    client: PgClient.layer({ url: Redacted.make(pgUrl) }) as Layer.Layer<SqlClient.SqlClient, unknown>,
    feed: ChangeFeed.layer(),
    reset: Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      yield* sql`DROP SCHEMA public CASCADE`
      yield* sql`CREATE SCHEMA public`
    }),
    create: `CREATE TABLE items (id TEXT PRIMARY KEY, "groupId" TEXT NOT NULL, title TEXT NOT NULL, done BOOLEAN NOT NULL)`
  },
  {
    name: "MySQL",
    client: MysqlClient.layer({
      host: mysqlUrl.hostname,
      port: Number(mysqlUrl.port),
      database: mysqlUrl.pathname.slice(1),
      username: decodeURIComponent(mysqlUrl.username),
      password: Redacted.make(decodeURIComponent(mysqlUrl.password)),
      poolConfig: { ssl: { rejectUnauthorized: false } }
    }) as Layer.Layer<SqlClient.SqlClient, unknown>,
    feed: ChangeFeed.layer(),
    reset: Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      const tables = yield* sql<{ readonly name: string }>`
        SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()`
      for (const { name } of tables) {
        yield* sql`DROP TABLE ${sql(name)}`
      }
    }),
    create:
      "CREATE TABLE items (id VARCHAR(64) PRIMARY KEY, groupId VARCHAR(64) NOT NULL, title VARCHAR(255) NOT NULL, done BOOLEAN NOT NULL)"
  }
] as const

export const makeDatabase = (database: (typeof databases)[number]) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient
      yield* database.reset
      yield* sql.unsafe(database.create)
      const feed = yield* ChangeFeed
      yield* feed.install(["items"])
    })
  ).pipe(Layer.provideMerge(database.feed), Layer.provideMerge(database.client))
