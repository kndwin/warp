import { Schema } from "effect"

export const SnapshotSchema = Schema.Struct({
  source: Schema.String,
  offset: Schema.NullOr(Schema.String),
  rows: Schema.Array(Schema.Tuple([Schema.String, Schema.Unknown]))
})
export type Snapshot = typeof SnapshotSchema.Type

export const SnapshotJsonSchema = Schema.fromJsonString(SnapshotSchema)
