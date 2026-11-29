import { AppApi } from "@warp/example-todo-shared/Domain"
import { Todo, TodoRejected } from "@warp/example-todo-shared/DomainSchema"
import * as Write from "@warp/server/Write"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlModel } from "effect/sql"

const reject = (e: unknown) => new TodoRejected({ reason: String(e) })

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "todos",
    Effect.fn(function* (handlers) {
      const repo = yield* SqlModel.makeRepository(Todo, { tableName: "todos", idColumn: "id", spanPrefix: "Todos" })
      return handlers.handleAll({
        create: ({ payload }) =>
          Write.make(
            Effect.gen(function* () {
              yield* repo.insertVoid(yield* Todo.insert.makeEffect(payload))
              yield* Effect.logInfo("todo created", payload.id)
            })
          ).pipe(
            Effect.map(({ txid }) => ({ txid })),
            Effect.mapError(reject)
          ),
        update: ({ params, payload }) =>
          Write.make(
            Effect.gen(function* () {
              const current = yield* repo.findById(params.id)
              yield* repo.updateVoid(Todo.update.make({ ...current, ...payload, id: params.id }))
              yield* Effect.logInfo("todo updated", params.id)
            })
          ).pipe(
            Effect.map(({ txid }) => ({ txid })),
            Effect.mapError(reject)
          ),
        remove: ({ params }) =>
          Write.make(
            Effect.gen(function* () {
              yield* repo.delete(params.id)
              yield* Effect.logInfo("todo deleted", params.id)
            })
          ).pipe(
            Effect.map(({ txid }) => ({ txid })),
            Effect.mapError(reject)
          )
      })
    })
  )
