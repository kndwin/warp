import { UiSchema } from "@effect/ui"
import { StatusSchema } from "@warp/client/CollectionSchema"
import { Schema } from "effect"
import { OpenTodoSchema } from "../../platform/sync/sync.schema.ts"

export const TodoListModelSchema = Schema.Struct({
  status: StatusSchema,
  rows: Schema.Array(OpenTodoSchema),
  draft: Schema.String,
  error: Schema.String
})
export type TodoListModel = typeof TodoListModelSchema.Type

export const TodoListMessageSchema = UiSchema.TaggedEnum({
  Synced: { status: StatusSchema, rows: Schema.Array(OpenTodoSchema) },
  ChangedDraft: { value: Schema.String },
  PressedAdd: {},
  Completed: { id: Schema.String },
  Settled: {},
  Failed: { reason: Schema.String }
})
