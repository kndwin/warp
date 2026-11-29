import { Subscription } from "@effect/ui"
import { Effect, Stream } from "effect"
import { UsersCollection } from "../user/user.collection.ts"
import { TodoListDef } from "./todo-list.define.ts"
import { TodoListMessageSchema } from "./todo-list.schema.ts"
import { TodosCollection } from "./todo.collection.ts"
import { TodoItemsQuery } from "./todo.live-query.ts"

const items = Stream.unwrap(
  Effect.gen(function* () {
    const todos = yield* TodosCollection
    const users = yield* UsersCollection
    return TodoItemsQuery({ todos, users })
  })
).pipe(Stream.map(({ status, rows }) => TodoListMessageSchema.Synced({ status, rows })))

export const subscriptions = TodoListDef.subscriptions(() => [Subscription.make("todo-items", items)])
