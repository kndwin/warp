import { Schema } from "effect"

export const TodoItemSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  assignee: Schema.NullOr(Schema.String)
})
export type TodoItem = typeof TodoItemSchema.Type
