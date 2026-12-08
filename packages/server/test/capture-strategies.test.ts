import { MysqlClient } from "@effect/sql-mysql2"
import { PgClient } from "@effect/sql-pg"
import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, layer } from "@effect/vitest"
import { Effect, Layer, Redacted, Ref, Schedule } from "effect"
import { FetchHttpClient } from "effect/http"
import { SqlClient } from "effect/sql"
import * as CaptureStrategy from "../src/platform/capture-strategy/capture-strategy.dsl.ts"
import type { ChangeSchema } from "../src/platform/change-feed/change-feed.schema.ts"
import { ChangeLog } from "../src/platform/change-log/change-log.service.ts"
import { ChangeFeed } from "../src/platform/change-feed/change-feed.service.ts"
import * as MysqlCapture from "../src/platform/mysql-capture/mysql-capture.dsl.ts"
import * as PostgresCapture from "../src/platform/postgres-capture/postgres-capture.dsl.ts"

const pgUrl = process.env["WARP_PG_URL"] ?? "postgres://warp@localhost:5433/warp_test"

const mysqlUrl = new URL(process.env["WARP_MYSQL_URL"] ?? "mysql://warp:warp@127.0.0.1:3307/warp_test")

const electricUrl = process.env["WARP_ELECTRIC_URL"] ?? "http://localhost:3010/v1/shape"

const postgres = PgClient.layer({ url: Redacted.make(pgUrl) })

const mysql = MysqlClient.layer({
  host: mysqlUrl.hostname,
  port: Number(mysqlUrl.port),
  database: mysqlUrl.pathname.slice(1),
  username: decodeURIComponent(mysqlUrl.username),
  password: Redacted.make(decodeURIComponent(mysqlUrl.password)),
  poolConfig: { ssl: { rejectUnauthorized: false } }
})

const sqlite = SqliteClient.layer({ filename: ":memory:" })

const pgTable = (table: string) =>
  `CREATE TABLE ${table} (id TEXT PRIMARY KEY, "groupId" TEXT NOT NULL, title TEXT NOT NULL, done BOOLEAN NOT NULL)`

const mysqlTable = (table: string) =>
  `CREATE TABLE ${table} (id VARCHAR(64) PRIMARY KEY, groupId VARCHAR(64) NOT NULL, title VARCHAR(255) NOT NULL, done BOOLEAN NOT NULL)`

const cases = [
  {
    name: "Poll on SQLite",
    table: "items",
    no: 0,
    yes: 1,
    create: pgTable,
    layer: ChangeFeed.layer({ capture: CaptureStrategy.Poll({ schedule: Schedule.spaced("20 millis") }) }).pipe(
      Layer.provideMerge(sqlite)
    )
  },
  {
    name: "Poll on Postgres",
    no: false,
    yes: true,
    table: "items_poll",
    create: pgTable,
    layer: ChangeFeed.layer({
      capture: CaptureStrategy.Poll({
        schedule: Schedule.min([Schedule.exponential("20 millis"), Schedule.spaced("1 second")])
      })
    }).pipe(Layer.provideMerge(postgres))
  },
  {
    name: "PostgresCapture.Notify",
    no: false,
    yes: true,
    table: "items_notify",
    create: pgTable,
    layer: ChangeFeed.layer({ capture: PostgresCapture.Notify({ fallback: Schedule.spaced("1 minute") }) }).pipe(
      Layer.provideMerge(postgres)
    )
  },
  {
    name: "PostgresCapture.Replication",
    no: false,
    yes: true,
    table: "items_replication",
    create: pgTable,
    layer: ChangeFeed.layer({
      capture: PostgresCapture.Replication({ slot: "warp_test", publication: "warp_test" })
    }).pipe(Layer.provideMerge(postgres), Layer.provide(ChangeLog.layerMemory))
  },
  {
    name: "PostgresCapture.Electric",
    no: false,
    yes: true,
    table: "items_electric",
    create: pgTable,
    layer: ChangeFeed.layer({ capture: PostgresCapture.Electric({ url: electricUrl }) }).pipe(
      Layer.provideMerge(postgres),
      Layer.provide([FetchHttpClient.layer, ChangeLog.layerMemory])
    )
  },
  {
    name: "Poll on MySQL",
    no: false,
    yes: true,
    table: "items_poll",
    create: mysqlTable,
    layer: ChangeFeed.layer().pipe(Layer.provideMerge(mysql))
  },
  {
    name: "MysqlCapture.Binlog",
    no: false,
    yes: true,
    table: "items_binlog",
    create: mysqlTable,
    layer: ChangeFeed.layer({ capture: MysqlCapture.Binlog({ serverId: 7406 }) }).pipe(
      Layer.provideMerge(mysql),
      Layer.provide(ChangeLog.layerMemory)
    )
  }
] as const satisfies ReadonlyArray<{
  readonly name: string
  readonly table: string
  readonly no: boolean | number
  readonly yes: boolean | number
  readonly create: (table: string) => string
  readonly layer: Layer.Layer<ChangeFeed | SqlClient.SqlClient, unknown>
}>

const following = (table: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const feed = yield* ChangeFeed
    const seen = yield* Ref.make<ReadonlyArray<typeof ChangeSchema.Type>>([])
    const start = yield* Ref.make(0)
    yield* Effect.addFinalizer(() => Effect.ignore(sql`DROP TABLE IF EXISTS ${sql(table)}`))
    const step = Effect.gen(function* () {
      const all = yield* Ref.get(seen)
      const position = all.at(-1)?.id ?? (yield* Ref.get(start))
      yield* feed.release(position)
      const changes = yield* feed.readAfter(position)
      yield* Ref.set(seen, [...all, ...changes])
      return changes.length > 0
    }).pipe(Effect.orDie)
    const arrived = (count: number) =>
      Ref.get(seen).pipe(
        Effect.map((all) => all.filter((c) => c.tbl === table)),
        Effect.repeat({ schedule: Schedule.spaced("20 millis"), until: (all) => all.length >= count }),
        Effect.timeout("15 seconds")
      )
    return { sql, feed, step, arrived, start }
  })

const run = Date.now().toString(36)

for (const capture of cases) {
  const table = `${capture.table}_${run}`
  const feedLayer: Layer.Layer<ChangeFeed | SqlClient.SqlClient, unknown> = capture.layer
  layer(feedLayer, { timeout: "30 seconds", excludeTestServices: true })(capture.name, (it) => {
    describe("ChangeFeed", () => {
      it.effect("captures a Warp write and an outside write in commit order, with rows and txids", () =>
        Effect.gen(function* () {
          // Arrange
          const { sql, feed, step, arrived, start } = yield* following(table)
          yield* sql.unsafe(capture.create(table))
          yield* feed.install([table])
          yield* feed.watch([table])
          const { position } = yield* feed.snapshot(sql`SELECT 1`)
          yield* Ref.set(start, position)
          yield* Effect.forkScoped(feed.follow(step))
          // Act
          const { txid } = yield* feed.write(
            sql`INSERT INTO ${sql(table)} ${sql.insert({ id: "a", groupId: "g", title: "One", done: capture.no })}`
          )
          yield* Effect.gen(function* () {
            yield* sql`UPDATE ${sql(table)} SET ${sql.update({ done: capture.yes })} WHERE id = 'a'`
            yield* sql`DELETE FROM ${sql(table)} WHERE id = 'a'`
          }).pipe(sql.withTransaction)
          const changes = yield* arrived(3)
          // Assert
          assert.isTrue(changes.every((c) => c.id > position))
          assert.deepStrictEqual(
            changes.map((c) => c.op),
            ["insert", "update", "delete"]
          )
          assert.strictEqual(changes[0]?.txid, txid)
          assert.deepStrictEqual(changes[0]?.new, { id: "a", groupId: "g", title: "One", done: false })
          assert.deepStrictEqual(changes[1]?.old?.["done"], false)
          assert.deepStrictEqual(changes[1]?.new?.["done"], true)
          assert.strictEqual(changes[1]?.txid, changes[2]?.txid)
          assert.notStrictEqual(changes[1]?.txid, txid)
          assert.deepStrictEqual(changes[2]?.old?.["id"], "a")
        })
      )
    })
  })
}
