import type { Expr } from "@warp/schema/expr-schema"
import { mapExprToFragment } from "@warp/schema/expr-map"
import type * as Table from "@warp/schema/table"
import { Effect, Schema } from "effect"
import { SqlClient, SqlModel, SqlSchema } from "effect/sql"

export const make = <T extends Table.Any>(table: T) =>
  Effect.gen(function* () {
    type M = T["~table"]["model"]
    type PK = T["~table"]["primaryKey"]
    const sql = yield* SqlClient.SqlClient
    const meta: Table.Meta<string, M, PK> = table["~table"]
    const repository = yield* SqlModel.makeRepository(meta.model, {
      tableName: meta.name,
      idColumn: meta.primaryKey,
      spanPrefix: meta.name
    })
    const findAll = (where: Expr) =>
      SqlSchema.findAll({
        Request: Schema.Void,
        Result: meta.model as M,
        execute: () => sql`SELECT * FROM ${sql(meta.name)} WHERE ${mapExprToFragment({ expr: where, sql })}`
      })(undefined)
    return { ...repository, table: meta, findAll }
  })
