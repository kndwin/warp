import { Subscription } from "@effect/ui"
import * as LiveQuery from "@warp/client/live-query"
import * as CollectionExpression from "@warp/schema/collection-expression"
import { Effect, Stream } from "effect"
import { UserCollection } from "../user/user.collection.ts"
import type { TodoListDef } from "./todo-list.component.ts"
import { TodoListMessageSchema } from "./todo-list.schema.ts"
import { TodoCollection } from "./todo.collection.ts"
import type { TodoItemSchema } from "./todo.schema.ts"

export const subscriptions = (def: typeof TodoListDef) =>
  def.subscriptions(() => [
    Subscription.make(
      "todo-items",
      Stream.unwrap(
        Effect.gen(function* () {
          const todos = yield* TodoCollection
          const users = yield* UserCollection
          return LiveQuery.make({
            from: { todo: todos },
            join: {
              with: { user: users },
              on: (columns) => CollectionExpression.eq(columns.todo.assigneeId, columns.user.id),
              kind: "left"
            },
            orderBy: (columns) => [columns.todo.done, columns.todo.title],
            select: ({ todo, user }): typeof TodoItemSchema.Type => ({
              id: todo.id,
              title: todo.title,
              done: todo.done,
              assignee: user?.name ?? null
            })
          })
        })
      ).pipe(Stream.map(({ status, rows }) => TodoListMessageSchema.Synced({ status, rows })))
    )
  ])
