import { UiSchema } from "@effect/ui"
import { StatusSchema } from "@warp/client/collection-schema"
import { Schema } from "effect"
import { IssueItemSchema } from "@warp/example-issues-collections/issue-schema"

export const IssueBoardModelSchema = Schema.Struct({
  status: StatusSchema,
  project: Schema.String,
  rows: Schema.Array(IssueItemSchema),
  draft: Schema.String,
  error: Schema.String
})

export const IssueBoardMessageSchema = UiSchema.TaggedEnum({
  Synced: { status: StatusSchema, rows: Schema.Array(IssueItemSchema) },
  NamedProject: { project: Schema.String },
  ChangedDraft: { value: Schema.String },
  PressedAdd: {},
  Toggled: { id: Schema.String, closed: Schema.Boolean },
  PressedMove: { id: Schema.String },
  Settled: {},
  Failed: { reason: Schema.String }
})
