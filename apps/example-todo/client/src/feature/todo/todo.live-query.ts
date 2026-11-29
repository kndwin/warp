import type { Collection } from "@warp/client/Collection"
import * as LiveQuery from "@warp/client/LiveQuery"
import type { User } from "@warp/example-todo-shared/DomainSchema"
import * as Expr from "@warp/schema/Expr"
import type { Todo } from "./todo.collection.ts"
import type { TodoItem } from "./todo.schema.ts"

export const TodoItemsQuery = ({
  todos,
  users
}: {
  readonly todos: Collection<Todo, any, any>
  readonly users: Collection<User, any, any>
}) =>
  LiveQuery.make({
    from: { t: todos },
    join: { with: { u: users }, on: (c) => Expr.eq(c.t.assigneeId, c.u.id), kind: "left" },
    orderBy: (c) => [c.t.done, c.t.title],
    select: ({ t, u }): TodoItem => ({ id: t.id, title: t.title, done: t.done, assignee: u?.name ?? null })
  })
