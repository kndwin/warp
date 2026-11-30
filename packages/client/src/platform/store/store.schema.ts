import { Schema } from "effect"

export const SnapshotSchema = Schema.Struct({
  source: Schema.String,
  offset: Schema.NullOr(Schema.String),
  rows: Schema.Array(Schema.Tuple([Schema.String, Schema.Unknown]))
})

export const SnapshotJsonSchema = Schema.fromJsonString(SnapshotSchema)
