import { Schema } from "effect"

export const BatchSchema = Schema.Struct({
  messages: Schema.Array(Schema.Unknown),
  offset: Schema.String,
  upToDate: Schema.Boolean
})
export type Batch = typeof BatchSchema.Type

export const ReadStateSchema = Schema.Struct({
  offset: Schema.String,
  cursor: Schema.UndefinedOr(Schema.String),
  upToDate: Schema.Boolean
})
export type ReadState = typeof ReadStateSchema.Type
