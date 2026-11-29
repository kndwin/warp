import { Command } from "@effect/ui"
import type { MutationFailed } from "@warp/client/CollectionSchema"
import { Effect, Schema } from "effect"
import { TodoPatchSchema } from "../../platform/sync/sync.schema.ts"
import { TodoSync } from "../../platform/sync/todo-sync.service.ts"
import { TodoListMessageSchema } from "./todo-list.schema.ts"

const settle = (write: Effect.Effect<void, MutationFailed>) =>
  write.pipe(
    Effect.match({
      onSuccess: () => TodoListMessageSchema.Settled(),
      onFailure: (e) => TodoListMessageSchema.Failed({ reason: e.reason })
    })
  )

export class InsertTodo extends Command.Service<InsertTodo>()("example-todo/InsertTodo", {
  args: { title: Schema.String },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sync = yield* TodoSync
      return ({ title }) => settle(sync.insert({ title, assigneeId: null }))
    })
  )
}

export class UpdateTodo extends Command.Service<UpdateTodo>()("example-todo/UpdateTodo", {
  args: { id: Schema.String, patch: TodoPatchSchema },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sync = yield* TodoSync
      return ({ id, patch }) => settle(sync.update(id, patch))
    })
  )
}

export class DeleteTodo extends Command.Service<DeleteTodo>()("example-todo/DeleteTodo", {
  args: { id: Schema.String },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sync = yield* TodoSync
      return ({ id }) => settle(sync.delete(id))
    })
  )
}
