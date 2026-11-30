import { Schema } from "effect"
import { InvalidShape } from "./shape.schema.ts"

export interface Shape<
  Name extends string = string,
  P extends Schema.Struct.Fields = Schema.Struct.Fields,
  F extends Schema.Struct.Fields = Schema.Struct.Fields,
  K extends keyof Schema.Struct<F>["Type"] & string = any
> {
  readonly name: Name
  readonly params: Schema.Struct<P>
  readonly row: Schema.Struct<F>
  readonly key: K
}

export type Any = Shape<string, any, any, any>
export type Row<S extends Any> = S["row"]["Type"]
export type Params<S extends Any> = S["params"]["Type"]

export const make = <
  const Name extends string,
  P extends Schema.Struct.Fields,
  F extends Schema.Struct.Fields,
  const K extends keyof Schema.Struct<F>["Type"] & string
>(
  name: Name,
  options: { readonly params: P; readonly row: Schema.Struct<F>; readonly key: K }
): Shape<Name, P, F, K> => {
  if (!Object.keys(options.row.fields).includes(options.key)) {
    throw new InvalidShape({ shape: name, reason: `key "${options.key}" is not a field of the row` })
  }
  return { name, params: Schema.Struct(options.params), row: options.row, key: options.key }
}
