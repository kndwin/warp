import { Command } from "@effect/ui"
import type { MutationFailed } from "@warp/client/CollectionSchema"
import { Effect, Schema } from "effect"
import { TodoSync } from "../../platform/sync/todo-sync.service.ts"
import { TodoListMessageSchema } from "./todo-list.schema.ts"

const settle = (write: Effect.Effect<void, MutationFailed>) =>
  write.pipe(
    Effect.match({
      onSuccess: () => TodoListMessageSchema.Settled(),
      onFailure: (e) => TodoListMessageSchema.Failed({ reason: e.reason })
    })
  )

export class CompleteTodo extends Command.Service<CompleteTodo>()("example-todo/CompleteTodo", {
  args: { id: Schema.String },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sync = yield* TodoSync
      return ({ id }) => settle(sync.complete(id))
    })
  )
}

export class AddTodo extends Command.Service<AddTodo>()("example-todo/AddTodo", {
  args: { title: Schema.String },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sync = yield* TodoSync
      return ({ title }) => settle(sync.add(title))
    })
  )
}
