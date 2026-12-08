import { Schema } from "effect"
import { RowSchema } from "../change-feed/change-feed.schema.ts"

export const CapturedChangeSchema = Schema.Struct({
  txid: Schema.NullOr(Schema.String),
  tbl: Schema.String,
  op: Schema.Literals(["insert", "update", "delete"]),
  old: Schema.NullOr(RowSchema),
  new: Schema.NullOr(RowSchema)
})

export class ChangeLogError extends Schema.TaggedError<ChangeLogError>()("ChangeLogError", {
  reason: Schema.String
}) {}
