import { Effect } from "effect"
import type { SqlClient } from "effect/sql"
import * as TableInfo from "../table-info/table-info.make.ts"

export interface Shadow {
  readonly text: string
  readonly params: (input: string, values: ReadonlyArray<unknown>) => ReadonlyArray<unknown>
}

const quote = (name: string) => `"${name.replaceAll(`"`, `""`)}"`

const backtick = (name: string) => `\`${name.replaceAll("`", "``")}\``

const literal = (text: string) => `'${text.replaceAll("'", "''")}'`

const before = (input: string, values: ReadonlyArray<unknown>) => [input, ...values]

const after = (input: string, values: ReadonlyArray<unknown>) => [...values, input]

export const make = (sql: SqlClient.SqlClient, table: string) =>
  Effect.gen(function* () {
    const info = yield* Effect.cached(TableInfo.make(sql, table))

    const shadow = (valueCount: number): Effect.Effect<Shadow, unknown> =>
      sql.onDialectOrElse({
        mysql: () =>
          Effect.map(info, ({ jsonTableColumns }) => ({
            text: `${backtick(table)} AS (SELECT c.* FROM JSON_TABLE(?, '$[*]' COLUMNS (${jsonTableColumns([])})) AS c)`,
            params: before
          })),
        sqlite: () =>
          Effect.map(info, ({ columns }) => ({
            text: `${quote(table)} AS (SELECT ${columns
              .map((column) => `json_extract(c.value, ${literal(`$."${column}"`)}) AS ${quote(column)}`)
              .join(", ")} FROM json_each(?) AS c)`,
            params: before
          })),
        orElse: () =>
          Effect.succeed({
            text: `${quote(table)} AS (SELECT * FROM jsonb_populate_recordset(NULL::${quote(table)}, $${valueCount + 1}::jsonb))`,
            params: after
          })
      })

    const decode = (rows: ReadonlyArray<Readonly<Record<string, unknown>>>) =>
      sql.onDialectOrElse({
        mysql: () => Effect.map(info, (found) => rows.map(found.decode)),
        sqlite: () => Effect.map(info, (found) => rows.map(found.decode)),
        orElse: () => Effect.succeed(rows)
      })

    return { shadow, decode }
  })
