import { TodoListDef } from "./todo-list.define.ts"
import { subscriptions } from "./todo-list.subscription.ts"
import { update } from "./todo-list.update.ts"
import { view } from "./todo-list.view.ts"

export const TodoList = TodoListDef.make({
  init: () => ({ status: "loading", rows: [], draft: "", error: "" }),
  update,
  view,
  subscriptions
})
