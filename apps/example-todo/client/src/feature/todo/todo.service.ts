import type { MutationFailed } from "@warp/client/CollectionSchema"
import * as DurableStreamCollection from "@warp/client/DurableStreamCollection"
import type { Result } from "@warp/client/LiveQuery"
import * as QueryCollection from "@warp/client/QueryCollection"
import { Context, Effect, Layer, type Stream } from "effect"
import { UsersCollection } from "../user/user.collection.ts"
import { TodosCollection } from "./todo.collection.ts"
import { TodoItemsQuery } from "./todo.live-query.ts"
import type { NewTodo, TodoItem, TodoPatch } from "./todo.schema.ts"

export class TodoSync extends Context.Service<
  TodoSync,
  {
    readonly items: Stream.Stream<Result<TodoItem>>
    readonly insert: (todo: NewTodo) => Effect.Effect<void, MutationFailed>
    readonly update: (id: string, patch: TodoPatch) => Effect.Effect<void, MutationFailed>
    readonly delete: (id: string) => Effect.Effect<void, MutationFailed>
  }
>()("@warp/example-todo-client/TodoSync") {
  static readonly layer = (config: { readonly orgId: string }) =>
    Layer.effect(
      TodoSync,
      Effect.gen(function* () {
        const todos = yield* DurableStreamCollection.make(TodosCollection, { orgId: config.orgId })
        const users = yield* QueryCollection.make(UsersCollection, { orgId: config.orgId })
        return TodoSync.of({
          items: TodoItemsQuery(todos, users),
          insert: (todo) =>
            Effect.suspend(() => todos.insert({ id: crypto.randomUUID(), orgId: config.orgId, done: false, ...todo })),
          update: (id, patch) => todos.update(id, patch),
          delete: (id) => todos.delete(id)
        })
      })
    )
}
