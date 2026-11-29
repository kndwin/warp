import type { MutationFailed } from "@warp/client/CollectionSchema"
import type { Result } from "@warp/client/LiveQuery"
import { Context, Effect, Layer, type Stream } from "effect"
import type { NewTodo, TodoItem, TodoPatch } from "./sync.schema.ts"
import * as TodoItems from "./todo-items.make.ts"
import * as Todos from "./todos.make.ts"
import * as Users from "./users.make.ts"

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
        const todos = yield* Todos.make({ orgId: config.orgId })
        const users = yield* Users.make({ orgId: config.orgId })
        return TodoSync.of({
          items: TodoItems.make(todos, users),
          insert: (todo) =>
            Effect.suspend(() => todos.insert({ id: crypto.randomUUID(), orgId: config.orgId, done: false, ...todo })),
          update: (id, patch) => todos.update(id, patch),
          delete: (id) => todos.delete(id)
        })
      })
    )
}
