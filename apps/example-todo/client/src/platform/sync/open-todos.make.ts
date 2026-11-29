import type { Collection } from "@warp/client/Collection"
import * as LiveQuery from "@warp/client/LiveQuery"
import * as Expr from "@warp/schema/Expr"
import type * as Shape from "@warp/schema/Shape"
import type { OrgTodos } from "@warp/example-todo-shared/Domain"
import type { User } from "@warp/example-todo-shared/DomainSchema"
import type { OpenTodo } from "./sync.schema.ts"

export const make = (
  todos: Collection<Shape.Row<typeof OrgTodos>, any, any>,
  users: Collection<typeof User.json.Type, any, any>
) =>
  LiveQuery.make({
    from: { t: todos },
    join: { with: { u: users }, on: (c) => Expr.eq(c.t.assigneeId, c.u.id), kind: "left" },
    where: (c) => Expr.eq(c.t.done, false),
    orderBy: (c) => [c.t.title],
    select: ({ t, u }): OpenTodo => ({ id: t.id, title: t.title, assignee: u?.name ?? null })
  })
