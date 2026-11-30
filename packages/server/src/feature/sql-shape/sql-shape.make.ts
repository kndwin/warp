import * as CollectionExpression from "@warp/schema/collection-expression"
import { mapExpressionToFragment } from "@warp/schema/collection-expression-map"
import { composeBound } from "@warp/schema/collection-expression-pure"
import type { Expression, ParamsSchema } from "@warp/schema/collection-expression-schema"
import type * as Shape from "@warp/schema/shape"
import { Effect, Schema } from "effect"
import { SqlClient, type Statement } from "effect/sql"
import type { RowSchema } from "../../platform/outbox/outbox.schema.ts"
import * as ShapeSource from "../../platform/shape-source/shape-source.make.ts"

type Where<S extends Shape.Any> =
  | {
      readonly where: (
        row: CollectionExpression.Columns<Shape.Row<S>>,
        params: CollectionExpression.Params<Shape.Params<S>>
      ) => Expression
    }
  | { readonly whereSql: (sql: Statement.Constructor, params: Shape.Params<S>) => Statement.Fragment }

export const makeWrites = <S extends Shape.Any>(shape: S, table: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const encodeRow = Schema.encodeEffect(shape.row) as (
      row: unknown
    ) => Effect.Effect<{ readonly [field: string]: unknown }, Schema.SchemaError>
    const key = sql(shape.key)
    const writes: ShapeSource.Writes<S> = {
      insert: (row) =>
        encodeRow(row).pipe(
          Effect.orDie,
          Effect.flatMap((encoded) => sql`INSERT INTO ${sql(table)} ${sql.insert(encoded)}`),
          Effect.asVoid
        ),
      update: (id, patch) =>
        Effect.gen(function* () {
          if (Object.keys(patch).length === 0) {
            return
          }
          yield* sql`UPDATE ${sql(table)} SET ${sql.update(Object.fromEntries(Object.entries(patch)))} WHERE ${key} = ${id}`
        }),
      delete: (id) => sql`DELETE FROM ${sql(table)} WHERE ${key} = ${id}`.pipe(Effect.asVoid)
    }

    return writes
  })

export const make = <S extends Shape.Any>(shape: S, options: { readonly table: string } & Where<S>) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const table = options.table
    const encodeParams = Schema.encodeEffect(shape.params) as (
      params: Shape.Params<S>
    ) => Effect.Effect<typeof ParamsSchema.Type, Schema.SchemaError>
    const filter = (params: Shape.Params<S>): Effect.Effect<Statement.Fragment> => {
      if ("whereSql" in options) {
        return Effect.succeed(options.whereSql(sql, params))
      }
      const expr = options.where(
        CollectionExpression.columns<Shape.Row<S>>(table),
        CollectionExpression.params<Shape.Params<S>>()
      )
      return encodeParams(params).pipe(
        Effect.map((encoded) => mapExpressionToFragment({ expr: composeBound({ expr, params: encoded }), sql })),
        Effect.orDie
      )
    }

    const snapshot = Effect.fnUntraced(function* (params: Shape.Params<S>) {
      const where = yield* filter(params)
      const rows = yield* sql<{ readonly row: typeof RowSchema.Type }>`
        SELECT to_jsonb(${sql(table)}) AS row FROM ${sql(table)} WHERE ${where}`
      return rows.map((r) => r.row)
    })

    const matches = Effect.fnUntraced(function* (params: Shape.Params<S>, rows: ReadonlyArray<typeof RowSchema.Type>) {
      if (rows.length === 0) {
        return []
      }
      const where = yield* filter(params)
      const input = JSON.stringify(rows.map((row, i) => ({ i, row })))
      const hits = yield* sql<{ readonly i: number }>`
        WITH ${sql(table)} AS (
          SELECT (jsonb_populate_record(NULL::${sql(table)}, c.row)).*, c.i AS "~warp_i"
          FROM jsonb_to_recordset(${input}::jsonb) AS c(i int, row jsonb)
        )
        SELECT "~warp_i" AS i FROM ${sql(table)} WHERE ${where}`
      const hit = new Set(hits.map((h) => Number(h.i)))
      return rows.map((_, i) => hit.has(i))
    })

    const writes = yield* makeWrites(shape, table)

    return ShapeSource.make({ shape, table, snapshot, matches, writes })
  })
