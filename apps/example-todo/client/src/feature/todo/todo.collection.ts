import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { SettleStrategy } from "@warp/client/settle-strategy"
import { TodoShape } from "@warp/example-todo-shared/domain-shape"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export class TodoCollection extends DurableStreamCollection.Service<TodoCollection>()("example-todo/Todo", {
  shape: TodoShape,
  persist: { key: ({ orgId }) => `todos:${orgId}` },
  onInsert: ({ row }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.todos.create({ payload: row })
      return SettleStrategy.Values()
    }),
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.todos.update({ params: { id: key }, payload: patch })
      return SettleStrategy.Key()
    }),
  onDelete: ({ key }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.todos.remove({ params: { id: key } })
      return SettleStrategy.Values()
    })
}) {}
