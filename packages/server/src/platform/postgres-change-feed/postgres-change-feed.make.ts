import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import type { ChangeSchema } from "../change-feed/change-feed.schema.ts"
import { captureFunctionSql, lockId } from "./postgres-change-feed.constant.ts"

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient

    const install = Effect.fn("PostgresChangeFeed.install")(function* (tables: ReadonlyArray<string>) {
      yield* sql`
        CREATE TABLE IF NOT EXISTS warp_changes (
          id bigserial PRIMARY KEY,
          txid text NOT NULL,
          tbl text NOT NULL,
          op text NOT NULL,
          old jsonb,
          new jsonb
        )`
      yield* sql.unsafe(captureFunctionSql)
      for (const t of tables) {
        yield* sql`DROP TRIGGER IF EXISTS warp_capture ON ${sql(t)}`
        yield* sql`
          CREATE TRIGGER warp_capture AFTER INSERT OR UPDATE OR DELETE ON ${sql(t)}
          FOR EACH ROW EXECUTE FUNCTION warp_capture()`
      }
    })

    const readAfter = Effect.fn("PostgresChangeFeed.readAfter")(function* (position: number) {
      const rows = yield* sql<typeof ChangeSchema.Type>`
        WITH page AS (SELECT id, txid FROM warp_changes WHERE id > ${position} ORDER BY id LIMIT 1000)
        SELECT id, txid, tbl, op, old, new FROM warp_changes
        WHERE id > ${position}
          AND (id <= (SELECT max(id) FROM page) OR txid = (SELECT txid FROM page ORDER BY id DESC LIMIT 1))
        ORDER BY id`
      return rows.map((r) => ({ ...r, id: Number(r.id) }))
    })

    const snapshot = <A, E, R>(read: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        yield* sql`SELECT pg_advisory_xact_lock(${lockId})`
        const [latest] = yield* sql<{ readonly p: string }>`SELECT coalesce(max(id), 0) AS p FROM warp_changes`
        return { position: Number(latest?.p ?? 0), value: yield* read }
      }).pipe(sql.withTransaction)

    const write = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const value = yield* effect
        const [row] = yield* sql<{ readonly txid: string }>`SELECT pg_current_xact_id()::text AS txid`
        return { txid: row?.txid ?? "", value }
      }).pipe(sql.withTransaction)

    return { install, readAfter, snapshot, write }
  })
