import * as DurableStreamCollection from "@warp/client/DurableStreamCollection"
import { TodoShape } from "@warp/example-todo-shared/Domain"
import type * as Shape from "@warp/schema/Shape"

export type Todo = Shape.Row<typeof TodoShape>

export class TodosCollection extends DurableStreamCollection.Service<TodosCollection>()("example-todo/Todos", {
  shape: TodoShape,
  persist: { key: ({ orgId }) => `todos:${orgId}` }
}) {}
