import { Html } from "@effect/ui/html"
import { TodoListMessageSchema, TodoListModelSchema } from "./todo-list.schema.ts"

export const TodoListDef = Html.component({
  name: "TodoList",
  model: TodoListModelSchema,
  message: TodoListMessageSchema
})
