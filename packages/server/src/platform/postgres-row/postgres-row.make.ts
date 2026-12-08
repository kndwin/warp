import { Effect } from "effect"
import type { SqlClient } from "effect/sql"
import type { RowSchema } from "../change-feed/change-feed.schema.ts"

export const make = (sql: SqlClient.SqlClient) =>
  Effect.fnUntraced(function* (table: string, rows: ReadonlyArray<typeof RowSchema.Type | null>) {
    const present = rows.filter((row): row is typeof RowSchema.Type => row !== null)
    if (present.length === 0) {
      return rows
    }
    const decoded = yield* sql<{ readonly row: typeof RowSchema.Type }>`
      SELECT to_jsonb(r) - 'ordinality' AS row
      FROM ROWS FROM (jsonb_populate_recordset(NULL::${sql(table)}, ${JSON.stringify(present)}::jsonb)) WITH ORDINALITY AS r
      ORDER BY r.ordinality`
    let i = 0
    return rows.map((row) => {
      if (row === null) {
        return null
      }
      return decoded[i++]?.row ?? row
    })
  })
