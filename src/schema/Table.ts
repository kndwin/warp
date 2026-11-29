/**
 * A synced table: an Effect `Model` plus the metadata the sync engine needs.
 *
 * The Model stays the single source of truth for every representation:
 * `select` / `insert` / `update` for the database, `json` for the wire,
 * `jsonCreate` / `jsonUpdate` for mutations.
 */
import type { Model } from "effect/schema"
import * as Expr from "./Expr.ts"

export type Row<M extends Model.Any> = M["json"]["Type"]

export type Cols<R> = { readonly [K in keyof R & string]: Expr.Col<R[K]> }

export interface Table<
  Name extends string = string,
  M extends Model.Any = Model.Any,
  PK extends keyof Row<M> & string = any
> {
  readonly name: Name
  readonly model: M
  readonly primaryKey: PK
  readonly filterable: ReadonlySet<keyof Row<M> & string>
  readonly cols: Cols<Row<M>>
}

export type Any = Table<string, any, any>

/** Column refs for any alias, e.g. `colsFor("t")` → `{ id: Col("t", "id"), ... }`. */
export const colsFor = <R>(alias: string): Cols<R> =>
  new Proxy({} as Cols<R>, { get: (_, name) => Expr.col(alias, String(name)) })

export class InvalidTable extends Error {}

export const make = <
  const Name extends string,
  M extends Model.Any,
  const PK extends keyof Row<M> & string,
  const F extends keyof Row<M> & string
>(name: Name, model: M, options: {
  readonly primaryKey: PK
  readonly filterable: ReadonlyArray<F>
}): Table<Name, M, PK> => {
  const fields = (variant: "json" | "jsonCreate") => Object.keys((model[variant] as unknown as { fields: object }).fields)
  // The key identifies rows on the client before the server has seen them,
  // so it must be writable from the client and readable everywhere.
  for (const v of ["json", "jsonCreate"] as const) {
    if (!fields(v).includes(options.primaryKey)) {
      throw new InvalidTable(`${name}: primary key "${options.primaryKey}" must be in the ${v} variant`)
    }
  }
  // Filters run on database rows (server) and on wire rows (client).
  for (const f of options.filterable) {
    if (!fields("json").includes(f)) throw new InvalidTable(`${name}: filterable "${f}" is not in the json variant`)
  }
  return {
    name,
    model,
    primaryKey: options.primaryKey,
    filterable: new Set(options.filterable),
    cols: colsFor(name)
  }
}
