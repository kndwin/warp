import type * as Shape from "@warp/schema/shape"
import * as ShapeSource from "@warp/server/shape-source"
import { makeWrites } from "@warp/server/sql-shape"
import * as TableInfo from "@warp/server/table-info"
import { Effect } from "effect"
import * as ReyloSql from "../../platform/reylo-sql/reylo-sql.make.ts"
import type { StandardQuery } from "../../platform/reylo-sql/reylo-sql.make.ts"

type Row = Readonly<Record<string, unknown>>

const quote = (name: string) => `"${name.replaceAll(`"`, `""`)}"`

const backtick = (name: string) => `\`${name.replaceAll("`", "``")}\``

const leadingWith = /^with\s+(recursive\s+)?/i

const leadingComments = /^(?:\s+|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*/

const escaped = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const qualifiedReference = (table: string) =>
  new RegExp(
    `(?:\\w+|"[^"]+"|\`[^\`]+\`)\\s*\\.\\s*(?:${escaped(table)}\\b|"${escaped(table)}"|\`${escaped(table)}\`)`,
    "i"
  )

const groupsWithUniqueKeys = (rows: ReadonlyArray<Row>, keyOf: (row: Row) => string) => {
  const groups: Array<{
    readonly keys: Set<string>
    readonly items: Array<{ readonly at: number; readonly row: Row }>
  }> = []
  rows.forEach((row, at) => {
    const key = keyOf(row)
    const group = groups.find((g) => !g.keys.has(key))
    if (group) {
      group.keys.add(key)
      group.items.push({ at, row })
      return
    }
    groups.push({ keys: new Set([key]), items: [{ at, row }] })
  })
  return groups
}

export const make = <S extends Shape.Any>(
  shape: S,
  options: {
    readonly table: string
    readonly query: StandardQuery<Shape.Params<S>, ReadonlyArray<Shape.Row<S>>>
  }
) =>
  Effect.gen(function* () {
    const reylo = yield* ReyloSql.make()
    const sql = reylo.sql
    const table = options.table
    const query = options.query["~standard"].query
    const text = query.text.slice(leadingComments.exec(query.text)?.[0].length ?? 0)
    if (qualifiedReference(table).test(text)) {
      return yield* Effect.die(
        `ReyloShape ${shape.name}: the query names ${table} with a schema, which matching cannot shadow`
      )
    }
    const keyOf = (row: Row) => String(row[shape.key])

    const tableInfo = yield* Effect.cached(TableInfo.make(sql, table))

    const shadowed = (source: string) => {
      const found = leadingWith.exec(text)
      if (found === null) {
        return `WITH ${source} ${text}`
      }
      return `${found[0]}${source}, ${text.slice(found[0].length)}`
    }

    const statementPg = (values: ReadonlyArray<unknown>) =>
      Effect.succeed({
        text: shadowed(
          `${quote(table)} AS (SELECT * FROM jsonb_populate_recordset(NULL::${quote(table)}, $${values.length + 1}::jsonb))`
        ),
        params: (input: string) => [...values, input]
      })

    const statementMysql = (values: ReadonlyArray<unknown>) =>
      Effect.map(tableInfo, ({ jsonTableColumns }) => ({
        text: shadowed(
          `${backtick(table)} AS (SELECT c.* FROM JSON_TABLE(?, '$[*]' COLUMNS (${jsonTableColumns([])})) AS c)`
        ),
        params: (input: string) => [input, ...values]
      }))

    const snapshot = (params: Shape.Params<S>) => reylo.run(options.query, params)

    const matches = Effect.fnUntraced(function* (params: Shape.Params<S>, rows: ReadonlyArray<Row>) {
      const hit = rows.map(() => false)
      const values = query.encode(params)
      const statement = yield* sql.onDialectOrElse({
        mysql: () => statementMysql(values),
        orElse: () => statementPg(values)
      })
      for (const group of groupsWithUniqueKeys(rows, keyOf)) {
        const input = JSON.stringify(group.items.map((item) => item.row))
        const found = new Set((yield* sql.unsafe<Row>(statement.text, statement.params(input))).map(keyOf))
        for (const { at, row } of group.items) {
          hit[at] = found.has(keyOf(row))
        }
      }
      return hit
    })

    const writes = yield* makeWrites(shape, table)

    return ShapeSource.make({ shape, table, snapshot, matches, writes })
  })
