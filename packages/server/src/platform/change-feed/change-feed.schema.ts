import { Schema } from "effect"

export const RowSchema = Schema.Record(Schema.String, Schema.Unknown)

export const ChangeSchema = Schema.Struct({
  id: Schema.Number,
  txid: Schema.NullOr(Schema.String),
  tbl: Schema.String,
  op: Schema.Literals(["insert", "update", "delete"]),
  old: Schema.NullOr(RowSchema),
  new: Schema.NullOr(RowSchema)
})
