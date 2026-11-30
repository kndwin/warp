import { Schema, Struct } from "effect"
import * as Expr from "../../platform/expr/expr.dsl.ts"
import { composeBound, composeNormalized, getColumns } from "../../platform/expr/expr.pure.ts"
import type { Col, Expr as ExprNode, Param, ParamsSchema } from "../../platform/expr/expr.schema.ts"
import type * as Table from "../../platform/table/table.make.ts"
import { InvalidShape } from "./shape.schema.ts"

export interface Shape<
  Name extends string = string,
  T extends Table.Any = Table.Any,
  P extends Schema.Struct.Fields = Schema.Struct.Fields,
  C extends keyof Table.Row<T["~table"]["model"]> & string = any
> {
  readonly name: Name
  readonly table: T
  readonly params: Schema.Struct<P>
  readonly columns: ReadonlyArray<C>
  readonly where: ExprNode
  readonly row: Schema.Codec<Pick<Table.Row<T["~table"]["model"]>, C>, any>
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
  const C extends keyof Table.Row<T["~table"]["model"]> & string
>(
  name: Name,
  table: T,
  options: {
    readonly params: P
    readonly where: (p: ParamRefs<P>) => ExprNode
    readonly columns: ReadonlyArray<Col<unknown, C>>
  }
): Shape<Name, T, P, C> => {
  const meta = table["~table"]
  const where = options.where(paramRefs<P>())
  for (const c of options.columns) {
    if (c.table !== meta.name) {
      throw new InvalidShape({ shape: name, reason: `column "${c.table}.${c.name}" is not on ${meta.name}` })
    }
  }
  const columns = options.columns.map((c) => c.name)
  if (!columns.includes(meta.primaryKey)) {
    throw new InvalidShape({ shape: name, reason: `columns must include the primary key "${meta.primaryKey}"` })
  }
  for (const c of getColumns({ expr: where })) {
    if (!c.startsWith(`${meta.name}.`)) {
      throw new InvalidShape({ shape: name, reason: `"${c}" is not a column of ${meta.name}` })
    }
    const column = c.slice(meta.name.length + 1)
    if (!meta.filterable.has(column)) {
      throw new InvalidShape({ shape: name, reason: `"${column}" is not filterable on ${meta.name}` })
    }
  }
  const jsonFields = meta.model.json.fields as Schema.Struct.Fields
  return {
    name,
    table,
    params: Schema.Struct(options.params),
    columns,
    where,
    row: Schema.Struct(Struct.pick(jsonFields, columns as any)) as any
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
  const hash = fnv1a(JSON.stringify([shape.table["~table"].name, where, shape.columns.toSorted()]))
  return { where, hash }
}
