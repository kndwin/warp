import { Schema } from "effect"

export const OpenTodoSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  assignee: Schema.NullOr(Schema.String)
})
export type OpenTodo = typeof OpenTodoSchema.Type
