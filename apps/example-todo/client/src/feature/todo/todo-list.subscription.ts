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
          return LiveQuery.from({ todo: todos }).pipe(
            LiveQuery.leftJoin({ user: users }, ({ todo, user }) => CollectionExpression.eq(todo.assigneeId, user.id)),
            LiveQuery.orderBy(({ todo }) => [todo.done, todo.title]),
            LiveQuery.select(({ todo, user }): typeof TodoItemSchema.Type => ({
              id: todo.id,
              title: todo.title,
              done: todo.done,
              assignee: user?.name ?? null
            })),
            LiveQuery.stream
          )
        })
      ).pipe(Stream.map(({ status, rows }) => TodoListMessageSchema.Synced({ status, rows })))
    )
  ])
