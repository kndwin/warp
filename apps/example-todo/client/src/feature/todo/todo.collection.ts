import * as DurableStreamCollection from "@warp/client/DurableStreamCollection"
import { TodoShape } from "@warp/example-todo-shared/Domain"
import type * as Shape from "@warp/schema/Shape"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export type Todo = Shape.Row<typeof TodoShape>

export class TodosCollection extends DurableStreamCollection.Service<TodosCollection>()("example-todo/Todos", {
  shape: TodoShape,
  persist: { key: ({ orgId }) => `todos:${orgId}` },
  onInsert: ({ row }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.todos.create({ payload: row })
    }),
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.todos.update({ params: { id: key }, payload: patch })
    }),
  onDelete: ({ key }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.todos.remove({ params: { id: key } })
    })
}) {}
