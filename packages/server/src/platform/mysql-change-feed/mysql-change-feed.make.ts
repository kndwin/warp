import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import type { ChangeSchema, RowSchema } from "../change-feed/change-feed.schema.ts"
import * as TableInfo from "../table-info/table-info.make.ts"

const quote = (name: string) => `\`${name.replaceAll("`", "``")}\``

const text = (value: string) => `'${value.replaceAll(`'`, `''`)}'`

const parsed = (value: unknown): typeof RowSchema.Type | null => {
  if (typeof value === "string") {
    return JSON.parse(value) as typeof RowSchema.Type
  }
  if (typeof value === "object" && value !== null) {
    return value as typeof RowSchema.Type
  }
  return null
}

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const tables = new Map<string, (row: typeof RowSchema.Type) => typeof RowSchema.Type>()

    const decoderOf = Effect.fnUntraced(function* (table: string) {
      const known = tables.get(table)
      if (known !== undefined) {
        return known
      }
      const { decode } = yield* TableInfo.make(sql, table)
      tables.set(table, decode)
      return decode
    })

    const install = Effect.fn("MysqlChangeFeed.install")(function* (names: ReadonlyArray<string>) {
      yield* sql`
        CREATE TABLE IF NOT EXISTS warp_changes (
          id BIGINT AUTO_INCREMENT PRIMARY KEY,
          txid VARCHAR(64),
          tbl VARCHAR(64) NOT NULL,
          op VARCHAR(8) NOT NULL,
          old JSON,
          new JSON
        )`
      yield* sql`
        CREATE TABLE IF NOT EXISTS warp_tx (
          id INT PRIMARY KEY,
          txid VARCHAR(64),
          counter BIGINT NOT NULL
        )`
      yield* sql`INSERT IGNORE INTO warp_tx (id, txid, counter) VALUES (1, NULL, 0)`
      for (const table of names) {
        const { columns } = yield* TableInfo.make(sql, table)
        const json = (ref: string) => `JSON_OBJECT(${columns.map((c) => `${text(c)}, ${ref}.${quote(c)}`).join(", ")})`
        const ops = [
          { op: "insert", event: "INSERT", old: "NULL", new: json("NEW") },
          { op: "update", event: "UPDATE", old: json("OLD"), new: json("NEW") },
          { op: "delete", event: "DELETE", old: json("OLD"), new: "NULL" }
        ]
        for (const capture of ops) {
          const name = quote(`warp_capture_${table}_${capture.op}`)
          yield* sql.unsafe(`DROP TRIGGER IF EXISTS ${name}`).unprepared
          yield* sql.unsafe(`
            CREATE TRIGGER ${name} AFTER ${capture.event} ON ${quote(table)} FOR EACH ROW BEGIN
              UPDATE warp_tx SET counter = counter WHERE id = 1;
              INSERT INTO warp_changes (txid, tbl, op, old, new) VALUES (
                (SELECT txid FROM warp_tx WHERE id = 1), ${text(table)}, ${text(capture.op)}, ${capture.old}, ${capture.new}
              );
            END`).unprepared
        }
      }
    })

    const readAfter = Effect.fn("MysqlChangeFeed.readAfter")(function* (position: number) {
      const rows = yield* sql<{
        readonly id: number
        readonly txid: string | null
        readonly tbl: string
        readonly op: (typeof ChangeSchema.Type)["op"]
        readonly old: unknown
        readonly new: unknown
      }>`
        WITH page AS (SELECT id, txid FROM warp_changes WHERE id > ${position} ORDER BY id LIMIT 1000)
        SELECT id, txid, tbl, op, old, new FROM warp_changes
        WHERE id > ${position}
          AND (id <= (SELECT max(id) FROM page) OR txid = (SELECT txid FROM page ORDER BY id DESC LIMIT 1))
        ORDER BY id`
      const changes: Array<typeof ChangeSchema.Type> = []
      for (const row of rows) {
        const decode = yield* decoderOf(row.tbl)
        const before = parsed(row.old)
        const after = parsed(row.new)
        changes.push({
          id: Number(row.id),
          txid: row.txid,
          tbl: row.tbl,
          op: row.op,
          old: before && decode(before),
          new: after && decode(after)
        })
      }
      return changes
    })

    const snapshot = <A, E, R>(read: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const [latest] = yield* sql<{ readonly p: number }>`SELECT coalesce(max(id), 0) AS p FROM warp_changes`
        return { position: Number(latest?.p ?? 0), value: yield* read }
      }).pipe(sql.withTransaction)

    const write = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        yield* sql`UPDATE warp_tx SET counter = counter + 1, txid = CONCAT('mysql:', counter) WHERE id = 1`
        const [row] = yield* sql<{ readonly txid: string }>`SELECT txid FROM warp_tx WHERE id = 1`
        const value = yield* effect
        yield* sql`UPDATE warp_tx SET txid = NULL WHERE id = 1`
        return { txid: row?.txid ?? "", value }
      }).pipe(sql.withTransaction)

    return { install, readAfter, snapshot, write }
  })
