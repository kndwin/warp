import { UiSchema } from "@effect/ui"
import { StatusSchema } from "@warp/client/collection-schema"
import { Schema } from "effect"
import { TodoItemSchema } from "./todo.schema.ts"

export const TodoListModelSchema = Schema.Struct({
  status: StatusSchema,
  rows: Schema.Array(TodoItemSchema),
  draft: Schema.String,
  error: Schema.String
})

export const TodoListMessageSchema = UiSchema.TaggedEnum({
  Synced: { status: StatusSchema, rows: Schema.Array(TodoItemSchema) },
  ChangedDraft: { value: Schema.String },
  PressedAdd: {},
  Toggled: { id: Schema.String, done: Schema.Boolean },
  PressedDelete: { id: Schema.String },
  Settled: {},
  Failed: { reason: Schema.String }
})
