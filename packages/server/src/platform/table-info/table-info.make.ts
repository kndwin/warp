import { Effect } from "effect"
import type { SqlClient } from "effect/sql"
import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import { mapStoredToRow } from "./table-info.pure.map.ts"

const backtick = (name: string) => `\`${name.replaceAll("`", "``")}\``

export const make = (sql: SqlClient.SqlClient, table: string) =>
  Effect.gen(function* () {
    const info = yield* sql.onDialectOrElse({
      mysql: () =>
        sql<{ readonly name: string; readonly type: string }>`
          SELECT COLUMN_NAME AS name, COLUMN_TYPE AS type FROM information_schema.columns
          WHERE table_schema = DATABASE() AND table_name = ${table}
          ORDER BY ORDINAL_POSITION`,
      orElse: () =>
        sql<{ readonly name: string; readonly type: string }>`
          SELECT name, type FROM pragma_table_info(${table})`
    })
    const booleans = info.filter((c) => /^(bool|tinyint\(1\))/i.test(c.type)).map((c) => c.name)
    const columns = info.map((c) => c.name)
    const decode = (row: typeof RowSchema.Type) => mapStoredToRow({ row, booleans })
    const jsonTableColumns = (extra: ReadonlyArray<{ readonly name: string; readonly type: string }>) =>
      [...info, ...extra].map((c) => `${backtick(c.name)} ${c.type} PATH '$."${c.name}"'`).join(", ")
    return { columns, decode, jsonTableColumns }
  })
