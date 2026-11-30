import { AppApi } from "@warp/example-todo-shared/domain-http-api"
import { TodoRejected, TodoRowSchema } from "@warp/example-todo-shared/domain-schema"
import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlSchema } from "effect/sql"

const reject = (e: unknown) => new TodoRejected({ reason: String(e) })

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "todos",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const findById = SqlSchema.findOne({
        Request: Schema.String,
        Result: TodoRowSchema,
        execute: (id) => sql`SELECT id, "orgId", "assigneeId", title, done FROM todos WHERE id = ${id}`
      })
      return handlers.handleAll({
        create: ({ payload }) =>
          Effect.gen(function* () {
            yield* sql`INSERT INTO todos ${sql.insert(payload)}`
            yield* Effect.logInfo("todo created", payload.id)
          }).pipe(sql.withTransaction, Effect.mapError(reject)),
        update: ({ params, payload }) =>
          Effect.gen(function* () {
            const current = yield* findById(params.id)
            const title = (payload.title ?? current.title).trim()
            yield* sql`UPDATE todos SET ${sql.update({ ...payload, title })} WHERE id = ${params.id}`
            yield* Effect.logInfo("todo updated", params.id)
          }).pipe(sql.withTransaction, Effect.mapError(reject)),
        remove: ({ params }) =>
          Effect.gen(function* () {
            yield* sql`DELETE FROM todos WHERE id = ${params.id}`
            yield* Effect.logInfo("todo deleted", params.id)
          }).pipe(sql.withTransaction, Effect.mapError(reject))
      })
    })
  )
