/**
 * A shape: a table, a filter with params, and a column projection.
 * Clients name a shape and pass params; the server binds them.
 */
import { Schema, Struct } from "effect"
import * as Expr from "./Expr.ts"
import type * as Table from "./Table.ts"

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
  /** The filter, with `Param` nodes still unbound. */
  readonly where: Expr.Expr
  /** Wire schema for one row of this shape: the json variant, projected. */
  readonly row: Schema.Codec<Pick<Table.Row<T["model"]>, C>, any>
}

export type Any = Shape<string, Table.Any, any, any>
export type Row<S extends Any> = S["row"]["Type"]
export type Params<S extends Any> = S["params"]["Type"]

export class InvalidShape extends Error {}

const paramsProxy = <P>(): { readonly [K in keyof P & string]: Expr.Param<P[K]> } =>
  new Proxy({} as any, { get: (_, name) => Expr.param(String(name)) })

export const define = <
  const Name extends string,
  T extends Table.Any,
  P extends Schema.Struct.Fields,
  const C extends keyof Table.Row<T["model"]> & string
>(name: Name, table: T, options: {
  readonly params: P
  readonly where: (
    t: Table.Cols<Table.Row<T["model"]>>,
    p: { readonly [K in keyof Schema.Struct<P>["Type"] & string]: Expr.Param<Schema.Struct<P>["Type"][K]> }
  ) => Expr.Expr
  readonly columns: ReadonlyArray<C>
}): Shape<Name, T, P, C> => {
  const where = options.where(table.cols, paramsProxy())
  if (!options.columns.includes(table.primaryKey)) {
    throw new InvalidShape(`${name}: columns must include the primary key "${table.primaryKey}"`)
  }
  for (const c of Expr.columns(where)) {
    const col = c.slice(table.name.length + 1)
    if (!table.filterable.has(col)) throw new InvalidShape(`${name}: "${col}" is not filterable on ${table.name}`)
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

/** FNV-1a: small, deterministic, and the same on server and client. */
const fnv1a = (s: string): string => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, "0")
}

/** Bind params and compute the shape's identity: same filter ⇒ same stream. */
export const instantiate = (shape: Any, params: Readonly<Record<string, Expr.Json>>) => {
  const where = Expr.normalize(Expr.bind(shape.where, params))
  const hash = fnv1a(JSON.stringify([shape.table.name, where, [...shape.columns].sort()]))
  return { where, hash }
}
