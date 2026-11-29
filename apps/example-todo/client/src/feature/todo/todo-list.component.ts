import { Html } from "@effect/ui/html"
import { subscriptions } from "./todo-list.subscription.ts"
import { TodoListMessageSchema, TodoListModelSchema } from "./todo-list.schema.ts"
import { update } from "./todo-list.update.ts"
import { view } from "./todo-list.view.ts"

export const TodoListDef = Html.component({
  name: "TodoList",
  model: TodoListModelSchema,
  message: TodoListMessageSchema
})

export const TodoList = TodoListDef.make({
  init: () => ({ status: "loading", rows: [], draft: "", error: "" }),
  update: update(TodoListDef),
  view: view(TodoListDef),
  subscriptions: subscriptions(TodoListDef)
})
