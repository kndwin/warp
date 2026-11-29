import { Command } from "@effect/ui"
import { TodoPatchSchema } from "@warp/example-todo-shared/DomainSchema"
import { Effect, Schema } from "effect"
import { TodoListMessageSchema } from "./todo-list.schema.ts"
import { TodosCollection } from "./todo.collection.ts"

export class InsertTodo extends Command.Service<InsertTodo>()("example-todo/InsertTodo", {
  args: { title: Schema.String },
  success: TodoListMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const todos = yield* TodosCollection
      return ({ title }) =>
        Effect.suspend(() =>
          todos.insert({ id: crypto.randomUUID(), orgId: todos.params.orgId, assigneeId: null, title, done: false })
        ).pipe(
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
      const todos = yield* TodosCollection
      return ({ id, patch }) =>
        todos.update(id, patch).pipe(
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
      const todos = yield* TodosCollection
      return ({ id }) =>
        todos.delete(id).pipe(
          Effect.match({
            onSuccess: () => TodoListMessageSchema.Settled(),
            onFailure: (e) => TodoListMessageSchema.Failed({ reason: e.reason })
          })
        )
    })
  )
}
