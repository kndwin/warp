import { Schema, Struct } from "effect"
import * as Expr from "../../platform/expr/expr.dsl.ts"
import { composeBound, composeNormalized, getColumns } from "../../platform/expr/expr.pure.ts"
import type { Expr as ExprNode, Param, ParamsSchema } from "../../platform/expr/expr.schema.ts"
import type * as Table from "../../platform/table/table.make.ts"
import { InvalidShape } from "./shape.schema.ts"

export interface Shape<
  Name extends string = string,
  T extends Table.Any = Table.Any,
  P extends Schema.Struct.Fields = Schema.Struct.Fields,
  C extends keyof Table.Row<T["model"]> & string = any
> {
  readonly name: Name
  readonly table: T
  readonly params: Schema.Struct<P>
  readonly columns: ReadonlyArray<C>
  readonly where: ExprNode
  readonly row: Schema.Codec<Pick<Table.Row<T["model"]>, C>, any>
}

export type Any = Shape<string, Table.Any, any, any>
export type Row<S extends Any> = S["row"]["Type"]
export type Params<S extends Any> = S["params"]["Type"]

type ParamRefs<P extends Schema.Struct.Fields> = {
  readonly [K in keyof Schema.Struct<P>["Type"] & string]: Param<Schema.Struct<P>["Type"][K]>
}

const paramRefs = <P extends Schema.Struct.Fields>(): ParamRefs<P> =>
  new Proxy({} as ParamRefs<P>, { get: (_, name) => Expr.param(String(name)) })

export const make = <
  const Name extends string,
  T extends Table.Any,
  P extends Schema.Struct.Fields,
  const C extends keyof Table.Row<T["model"]> & string
>(
  name: Name,
  table: T,
  options: {
    readonly params: P
    readonly where: (t: Table.Cols<Table.Row<T["model"]>>, p: ParamRefs<P>) => ExprNode
    readonly columns: ReadonlyArray<C>
  }
): Shape<Name, T, P, C> => {
  const where = options.where(table.cols, paramRefs<P>())
  if (!options.columns.includes(table.primaryKey)) {
    throw new InvalidShape({ shape: name, reason: `columns must include the primary key "${table.primaryKey}"` })
  }
  for (const c of getColumns({ expr: where })) {
    const column = c.slice(table.name.length + 1)
    if (!table.filterable.has(column)) {
      throw new InvalidShape({ shape: name, reason: `"${column}" is not filterable on ${table.name}` })
    }
  }
  const jsonFields = table.model.json.fields as Schema.Struct.Fields
  return {
    name,
    table,
    params: Schema.Struct(options.params),
    columns: options.columns,
    where,
    row: Schema.Struct(Struct.pick(jsonFields, options.columns as any)) as any
  }
}

const fnv1a = (s: string): string => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, "0")
}

export const makeInstance = (shape: Any, params: typeof ParamsSchema.Type) => {
  const where = composeNormalized({ expr: composeBound({ expr: shape.where, params }) })
  const hash = fnv1a(JSON.stringify([shape.table.name, where, shape.columns.toSorted()]))
  return { where, hash }
}
