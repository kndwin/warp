import type { Model } from "effect/schema"
import * as Expr from "../expr/expr.dsl.ts"
import type { Col } from "../expr/expr.schema.ts"
import { InvalidTable } from "./table.schema.ts"

export type Row<M extends Model.Any> = M["json"]["Type"]

export type Cols<R> = { readonly [K in keyof R & string]: Col<R[K], K> }

export interface Meta<
  Name extends string = string,
  M extends Model.Any = Model.Any,
  PK extends keyof Row<M> & string = any
> {
  readonly name: Name
  readonly model: M
  readonly primaryKey: PK
  readonly filterable: ReadonlySet<keyof Row<M> & string>
}

export type Table<
  Name extends string = string,
  M extends Model.Any = Model.Any,
  PK extends keyof Row<M> & string = any
> = Cols<Row<M>> & { readonly "~table": Meta<Name, M, PK> }

export type Any = Table<string, any, any>

export const makeColumns = <R>(alias: string): Cols<R> =>
  new Proxy({} as Cols<R>, { get: (_, name) => Expr.col(alias, String(name)) })

const fieldsOf = (model: Model.Any, variant: "json" | "jsonCreate") =>
  Object.keys((model[variant] as unknown as { readonly fields: object }).fields)

export const make = <
  const Name extends string,
  M extends Model.Any,
  const PK extends keyof Row<M> & string,
  const F extends keyof Row<M> & string
>(
  name: Name,
  model: M,
  options: { readonly primaryKey: PK; readonly filterable: ReadonlyArray<F> }
): Table<Name, M, PK> => {
  for (const variant of ["json", "jsonCreate"] as const) {
    if (!fieldsOf(model, variant).includes(options.primaryKey)) {
      throw new InvalidTable({ table: name, reason: `primary key "${options.primaryKey}" is not in ${variant}` })
    }
  }
  for (const f of options.filterable) {
    if (!fieldsOf(model, "json").includes(f)) {
      throw new InvalidTable({ table: name, reason: `filterable "${f}" is not in json` })
    }
  }
  const columns = Object.fromEntries(fieldsOf(model, "json").map((field) => [field, Expr.col(name, field)]))
  const meta: Meta<Name, M, PK> = {
    name,
    model,
    primaryKey: options.primaryKey,
    filterable: new Set(options.filterable)
  }
  return { ...columns, "~table": meta } as Table<Name, M, PK>
}
