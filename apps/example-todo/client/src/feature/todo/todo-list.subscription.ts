import { Subscription } from "@effect/ui"
import * as CollectionQuery from "@warp/client/collection-query"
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
          return CollectionQuery.from({ todo: todos }).pipe(
            CollectionQuery.leftJoin({ user: users }, ({ todo, user }) =>
              CollectionExpression.eq(todo.assigneeId, user.id)
            ),
            CollectionQuery.orderBy(({ todo }) => [todo.done, todo.title]),
            CollectionQuery.select(({ todo, user }): typeof TodoItemSchema.Type => ({
              id: todo.id,
              title: todo.title,
              done: todo.done,
              assignee: user?.name ?? null
            })),
            CollectionQuery.stream
          )
        })
      ).pipe(Stream.map(({ status, rows }) => TodoListMessageSchema.Synced({ status, rows })))
    )
  ])
