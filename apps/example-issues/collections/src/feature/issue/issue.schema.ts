import { Schema } from "effect"

export const IssueItemSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  closed: Schema.Boolean,
  assignee: Schema.NullOr(Schema.String)
})
