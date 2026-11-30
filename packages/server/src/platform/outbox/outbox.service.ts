import type * as Table from "@warp/schema/table"
import { Context, Effect, Layer } from "effect"
import { SqlClient, type SqlError } from "effect/sql"
import { captureFunctionSql } from "./outbox.constant.ts"
import type { ChangeSchema } from "./outbox.schema.ts"

export class Outbox extends Context.Service<
  Outbox,
  {
    readonly install: (tables: ReadonlyArray<Table.Any>) => Effect.Effect<void, SqlError.SqlError>
    readonly readAfter: (position: number) => Effect.Effect<ReadonlyArray<typeof ChangeSchema.Type>, SqlError.SqlError>
  }
>()("@warp/server/outbox") {
  static readonly layer = Layer.effect(
    Outbox,
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient

      const install = Effect.fn("Outbox.install")(function* (tables: ReadonlyArray<Table.Any>) {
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
          yield* sql`DROP TRIGGER IF EXISTS warp_capture ON ${sql(t["~table"].name)}`
          yield* sql`
            CREATE TRIGGER warp_capture AFTER INSERT OR UPDATE OR DELETE ON ${sql(t["~table"].name)}
            FOR EACH ROW EXECUTE FUNCTION warp_capture()`
        }
      })

      const readAfter = Effect.fn("Outbox.readAfter")(function* (position: number) {
        const rows = yield* sql<typeof ChangeSchema.Type>`
          SELECT id, txid, tbl, op, old, new FROM warp_changes
          WHERE id > ${position} ORDER BY id LIMIT 1000`
        return rows.map((r) => ({ ...r, id: Number(r.id) }))
      })

      return Outbox.of({ install, readAfter })
    })
  )
}
