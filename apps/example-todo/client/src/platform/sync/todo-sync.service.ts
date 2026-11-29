import type { MutationFailed } from "@warp/client/CollectionSchema"
import * as DurableStreamCollection from "@warp/client/DurableStreamCollection"
import type { Result } from "@warp/client/LiveQuery"
import { OrgTodos } from "@warp/example-todo-shared/Domain"
import { Context, Effect, Layer, type Stream } from "effect"
import * as OpenTodos from "./open-todos.make.ts"
import type { OpenTodo } from "./sync.schema.ts"
import * as Users from "./users.make.ts"

export class TodoSync extends Context.Service<
  TodoSync,
  {
    readonly open: Stream.Stream<Result<OpenTodo>>
    readonly complete: (id: string) => Effect.Effect<void, MutationFailed>
    readonly add: (title: string) => Effect.Effect<void, MutationFailed>
  }
>()("@warp/example-todo-client/TodoSync") {
  static readonly layer = (config: { readonly orgId: string }) =>
    Layer.effect(
      TodoSync,
      Effect.gen(function* () {
        const todos = yield* DurableStreamCollection.make(OrgTodos, { orgId: config.orgId })
        const users = yield* Users.make({ orgId: config.orgId })
        return TodoSync.of({
          open: OpenTodos.make(todos, users),
          complete: (id) => todos.update(id, { done: true }),
          add: (title) =>
            Effect.suspend(() =>
              todos.insert({ id: crypto.randomUUID(), orgId: config.orgId, assigneeId: null, title, done: false })
            )
        })
      })
    )
}
