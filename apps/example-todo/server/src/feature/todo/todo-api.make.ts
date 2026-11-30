import { AppApi, TodoTable } from "@warp/example-todo-shared/domain"
import * as Repository from "@warp/server/repository"
import { Todo, TodoRejected } from "@warp/example-todo-shared/domain-schema"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient } from "effect/sql"

const reject = (e: unknown) => new TodoRejected({ reason: String(e) })

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "todos",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const repo = yield* Repository.make(TodoTable)
      return handlers.handleAll({
        create: ({ payload }) =>
          Effect.gen(function* () {
            yield* repo.insertVoid(yield* Todo.insert.makeEffect(payload))
            yield* Effect.logInfo("todo created", payload.id)
          }).pipe(sql.withTransaction, Effect.mapError(reject)),
        update: ({ params, payload }) =>
          Effect.gen(function* () {
            const current = yield* repo.findById(params.id)
            const title = (payload.title ?? current.title).trim()
            yield* repo.updateVoid(Todo.update.make({ ...current, ...payload, title, id: params.id }))
            yield* Effect.logInfo("todo updated", params.id)
          }).pipe(sql.withTransaction, Effect.mapError(reject)),
        remove: ({ params }) =>
          Effect.gen(function* () {
            yield* repo.delete(params.id)
            yield* Effect.logInfo("todo deleted", params.id)
          }).pipe(sql.withTransaction, Effect.mapError(reject))
      })
    })
  )
