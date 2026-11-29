import { Command } from "@effect/ui"
import { Effect, Schema } from "effect"
import { TodoListMessageSchema } from "./todo-list.schema.ts"
import { TodoPatchSchema } from "./todo.schema.ts"
import { TodoSync } from "./todo.service.ts"

export class InsertTodo extends Command.Service<InsertTodo>()("example-todo/InsertTodo", {
  args: { title: Schema.String },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const sync = yield* TodoSync
      return ({ title }) =>
        sync.insert({ title, assigneeId: null }).pipe(
          Effect.match({
            onSuccess: () => TodoListMessageSchema.Settled(),
            onFailure: (e) => TodoListMessageSchema.Failed({ reason: e.reason })
          })
        )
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
      return ({ id, patch }) =>
        sync.update(id, patch).pipe(
          Effect.match({
            onSuccess: () => TodoListMessageSchema.Settled(),
            onFailure: (e) => TodoListMessageSchema.Failed({ reason: e.reason })
          })
        )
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
      return ({ id }) =>
        sync.delete(id).pipe(
          Effect.match({
            onSuccess: () => TodoListMessageSchema.Settled(),
            onFailure: (e) => TodoListMessageSchema.Failed({ reason: e.reason })
          })
        )
    })
  )
}
