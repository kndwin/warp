import { MysqlClient } from "@effect/sql-mysql2"
import ZongJi, { type AnyBinlogEvent } from "@vlasky/zongji"
import { Deferred, Effect, Option, Queue, Redacted, Schedule, Stream } from "effect"
import { SqlClient } from "effect/sql"
import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import type { CapturedChangeSchema } from "../change-log/change-log.schema.ts"
import * as LogFeed from "../log-feed/log-feed.make.ts"
import * as TableInfo from "../table-info/table-info.make.ts"
import type { BinlogConnectionSchema } from "./mysql-binlog-feed.schema.ts"

const txidTable = "warp_txids"

const rowOf = (row: Record<string, unknown>) => JSON.parse(JSON.stringify(row)) as typeof RowSchema.Type

export const make = (options: {
  readonly serverId: number
  readonly connection: Option.Option<typeof BinlogConnectionSchema.Type>
}) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const mysql = yield* MysqlClient.MysqlClient
    const scope = yield* Effect.scope
    const log = yield* LogFeed.make()
    const [current] = yield* sql<{ readonly name: string }>`SELECT DATABASE() AS name`.pipe(Effect.orDie)
    const database = current?.name ?? ""

    const settings = Option.match(options.connection, {
      onNone: () => ({
        uri: mysql.config.url && Redacted.value(mysql.config.url),
        host: mysql.config.host,
        port: mysql.config.port,
        user: mysql.config.username,
        password: mysql.config.password && Redacted.value(mysql.config.password),
        ssl: mysql.config.poolConfig?.ssl
      }),
      onSome: (c) => ({ host: c.host, port: c.port, user: c.user, password: Redacted.value(c.password) })
    })
    const dsn = Object.fromEntries(
      Object.entries(settings).filter(([, value]) => value !== undefined)
    ) as ConstructorParameters<typeof ZongJi>[0]

    const decoders = new Map<string, (row: typeof RowSchema.Type) => typeof RowSchema.Type>()
    const decoderOf = Effect.fnUntraced(function* (table: string) {
      const known = decoders.get(table)
      if (known !== undefined) {
        return known
      }
      const { decode } = yield* TableInfo.make(sql, table)
      decoders.set(table, decode)
      return decode
    })

    const install = Effect.fn("MysqlBinlogFeed.install")(function* () {
      yield* sql.unsafe(`CREATE TABLE IF NOT EXISTS ${txidTable} (txid VARCHAR(64) NOT NULL) ENGINE=BLACKHOLE`)
    })

    const events = (tables: ReadonlyArray<string>, ready: Deferred.Deferred<void>) =>
      Stream.callback<AnyBinlogEvent, Error>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const zongji = new ZongJi(dsn)
            zongji.on("binlog", (event: AnyBinlogEvent) => {
              Queue.offerUnsafe(queue, event)
            })
            zongji.on("ready", () => {
              Effect.runFork(Deferred.succeed(ready, undefined))
            })
            zongji.on("error", (error: Error) => {
              Effect.runFork(Queue.fail(queue, error))
            })
            zongji.start({
              serverId: options.serverId,
              startAtEnd: true,
              includeEvents: ["gtid", "tablemap", "writerows", "updaterows", "deleterows", "xid"],
              includeSchema: { [database]: [...tables, txidTable] }
            })
            return zongji
          }),
          (zongji) => Effect.sync(() => zongji.stop())
        )
      )

    let gtid: string | null = null
    let txid: string | null = null
    let pending: Array<typeof CapturedChangeSchema.Type> = []

    const commit = Effect.gen(function* () {
      const changes: Array<typeof CapturedChangeSchema.Type> = []
      for (const change of pending) {
        const decode = yield* decoderOf(change.tbl)
        changes.push({
          ...change,
          txid: txid ?? gtid,
          old: change.old && decode(change.old),
          new: change.new && decode(change.new)
        })
      }
      pending = []
      txid = null
      gtid = null
      yield* log.push(changes)
    })

    const handle = (event: AnyBinlogEvent) => {
      const name = event.getEventName()
      if (name === "gtid") {
        gtid = event.gtid ?? null
        return Effect.void
      }
      if (name === "xid") {
        return commit
      }
      if (event.getEventName() === "writerows" || name === "updaterows" || name === "deleterows") {
        const rows = event as Extract<AnyBinlogEvent, { readonly rows: unknown }>
        const table = rows.tableMap[rows.tableId]?.tableName ?? ""
        for (const row of rows.rows as ReadonlyArray<Record<string, unknown>>) {
          if (table === txidTable) {
            txid = String(row["txid"])
            continue
          }
          if (name === "writerows") {
            pending.push({ txid: null, tbl: table, op: "insert", old: null, new: rowOf(row) })
          } else if (name === "deleterows") {
            pending.push({ txid: null, tbl: table, op: "delete", old: rowOf(row), new: null })
          } else {
            const update = row as { readonly before: Record<string, unknown>; readonly after: Record<string, unknown> }
            pending.push({ txid: null, tbl: table, op: "update", old: rowOf(update.before), new: rowOf(update.after) })
          }
        }
      }
      return Effect.void
    }

    let started = false

    const watch = Effect.fnUntraced(function* (tables: ReadonlyArray<string>) {
      if (started) {
        return
      }
      started = true
      const ready = yield* Deferred.make<void>()
      const follow = Stream.runForEach(events(tables, ready), handle).pipe(
        Effect.catchCause((cause) => Effect.logWarning("binlog stopped, starting again", cause)),
        Effect.repeat(Schedule.spaced("1 second"))
      )
      yield* Effect.forkIn(follow, scope)
      yield* Deferred.await(ready)
    })

    const write = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const id = `warp:${crypto.randomUUID()}`
        yield* sql`INSERT INTO ${sql(txidTable)} (txid) VALUES (${id})`
        const value = yield* effect
        return { txid: id, value }
      }).pipe(sql.withTransaction)

    return {
      install,
      watch,
      readAfter: log.readAfter,
      release: log.release,
      snapshot: log.snapshot,
      write,
      follow: log.follow
    }
  })
