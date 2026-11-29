import { Subscription } from "@effect/ui"
import { Effect, Stream } from "effect"
import { TodoSync } from "../../platform/sync/todo-sync.service.ts"
import { TodoListDef } from "./todo-list.define.ts"
import { TodoListMessageSchema } from "./todo-list.schema.ts"

const openTodos = Stream.unwrap(
  Effect.gen(function* () {
    const sync = yield* TodoSync
    return sync.open
  })
).pipe(Stream.map(({ status, rows }) => TodoListMessageSchema.Synced({ status, rows })))

export const subscriptions = TodoListDef.subscriptions(() => [Subscription.make("open-todos", openTodos)])
