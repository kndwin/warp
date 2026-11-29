import { Subscription } from "@effect/ui"
import * as LiveQuery from "@warp/client/LiveQuery"
import * as Expr from "@warp/schema/Expr"
import { Effect, Stream } from "effect"
import { UsersCollection } from "../user/user.collection.ts"
import type { TodoListDef } from "./todo-list.component.ts"
import { TodoListMessageSchema } from "./todo-list.schema.ts"
import { TodosCollection } from "./todo.collection.ts"
import type { TodoItem } from "./todo.schema.ts"

const items = Stream.unwrap(
  Effect.gen(function* () {
    const todos = yield* TodosCollection
    const users = yield* UsersCollection
    return LiveQuery.make({
      from: { todo: todos },
      join: { with: { user: users }, on: (columns) => Expr.eq(columns.todo.assigneeId, columns.user.id), kind: "left" },
      orderBy: (columns) => [columns.todo.done, columns.todo.title],
      select: ({ todo, user }): TodoItem => ({
        id: todo.id,
        title: todo.title,
        done: todo.done,
        assignee: user?.name ?? null
      })
    })
  })
).pipe(Stream.map(({ status, rows }) => TodoListMessageSchema.Synced({ status, rows })))

export const subscriptions = (def: typeof TodoListDef) =>
  def.subscriptions(() => [Subscription.make("todo-items", items)])
