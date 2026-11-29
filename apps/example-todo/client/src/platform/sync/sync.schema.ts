import { Schema } from "effect"

export const TodoItemSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  assignee: Schema.NullOr(Schema.String)
})
export type TodoItem = typeof TodoItemSchema.Type

export const TodoPatchSchema = Schema.Struct({
  title: Schema.optionalKey(Schema.String),
  done: Schema.optionalKey(Schema.Boolean),
  assigneeId: Schema.optionalKey(Schema.NullOr(Schema.String))
})
export type TodoPatch = typeof TodoPatchSchema.Type

export const NewTodoSchema = Schema.Struct({
  title: Schema.String,
  assigneeId: Schema.NullOr(Schema.String)
})
export type NewTodo = typeof NewTodoSchema.Type
