/**
 * Change capture: a trigger writes {txid, table, op, old, new} for every row
 * change into `warp_changes`, in the same transaction as the write.
 *
 * Using a trigger (instead of inserting from mutation handlers) means:
 * - mutation handlers can use `SqlModel` repositories unchanged,
 * - the old row is captured atomically, so move-in/move-out is correct,
 * - writes made outside Warp (plain SQL, other services) are captured too.
 */
import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import type * as Table from "../schema/Table.ts"

/**
 * One advisory lock serializes tracked writes from their first change until
 * commit, so `warp_changes.id` order is commit order. Simple and correct;
 * it caps write throughput. Replacing it (txid snapshots, or logical
 * replication) is what the doc's WalSource milestone is for.
 */
export const LOCK_ID = 7_406_001

export const install = (tables: ReadonlyArray<Table.Any>) =>
  Effect.gen(function*() {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE IF NOT EXISTS warp_changes (
        id bigserial PRIMARY KEY,
        txid text NOT NULL,
        tbl text NOT NULL,
        op text NOT NULL,
        old jsonb,
        new jsonb
      )`
    yield* sql.unsafe(`
      CREATE OR REPLACE FUNCTION warp_capture() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM pg_advisory_xact_lock(${LOCK_ID});
        INSERT INTO warp_changes (txid, tbl, op, old, new) VALUES (
          pg_current_xact_id()::text,
          TG_TABLE_NAME,
          lower(TG_OP),
          CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END,
          CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END
        );
        RETURN NULL;
      END $$`)
    for (const t of tables) {
      yield* sql`DROP TRIGGER IF EXISTS warp_capture ON ${sql(t.name)}`
      yield* sql`
        CREATE TRIGGER warp_capture AFTER INSERT OR UPDATE OR DELETE ON ${sql(t.name)}
        FOR EACH ROW EXECUTE FUNCTION warp_capture()`
    }
  })

export interface Change {
  readonly id: number
  readonly txid: string
  readonly tbl: string
  readonly op: "insert" | "update" | "delete"
  readonly old: Record<string, unknown> | null
  readonly new: Record<string, unknown> | null
}

export const readAfter = (position: number, limit = 1000) =>
  Effect.gen(function*() {
    const sql = yield* SqlClient.SqlClient
    const rows = yield* sql<Change>`
      SELECT id, txid, tbl, op, old, new FROM warp_changes
      WHERE id > ${position} ORDER BY id LIMIT ${limit}`
    return rows.map((r) => ({ ...r, id: Number(r.id) }))
  })
