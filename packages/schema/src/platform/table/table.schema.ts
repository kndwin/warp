import { Schema } from "effect"

export class InvalidTable extends Schema.TaggedError<InvalidTable>()("InvalidTable", {
  table: Schema.String,
  reason: Schema.String
}) {}
