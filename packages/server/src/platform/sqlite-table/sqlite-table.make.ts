import { Effect } from "effect"
import type { SqlClient } from "effect/sql"
import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import { mapSqliteToRow } from "./sqlite-table.pure.map.ts"

export const make = (sql: SqlClient.SqlClient, table: string) =>
  Effect.gen(function* () {
    const info = yield* sql<{ readonly name: string; readonly type: string }>`
      SELECT name, type FROM pragma_table_info(${table})`
    const booleans = info.filter((c) => /^bool/i.test(c.type)).map((c) => c.name)
    const columns = info.map((c) => c.name)
    const decode = (row: typeof RowSchema.Type) => mapSqliteToRow({ row, booleans })
    return { columns, decode }
  })
