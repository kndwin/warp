import type { Collection } from "@warp/client/Collection"
import * as LiveQuery from "@warp/client/LiveQuery"
import type { User } from "@warp/example-todo-shared/DomainSchema"
import * as Expr from "@warp/schema/Expr"
import type { TodoItem } from "./sync.schema.ts"
import type { Todo } from "./todos.make.ts"

export const make = (todos: Collection<Todo, any, any>, users: Collection<User, any, any>) =>
  LiveQuery.make({
    from: { t: todos },
    join: { with: { u: users }, on: (c) => Expr.eq(c.t.assigneeId, c.u.id), kind: "left" },
    orderBy: (c) => [c.t.done, c.t.title],
    select: ({ t, u }): TodoItem => ({ id: t.id, title: t.title, done: t.done, assignee: u?.name ?? null })
  })
