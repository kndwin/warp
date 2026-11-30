import { AppApi } from "@warp/example-todo-shared/domain-http-api"
import { UserNotFound, UserSchema } from "@warp/example-todo-shared/domain-schema"
import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlSchema } from "effect/sql"

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "users",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const rename = SqlSchema.findOne({
        Request: Schema.Struct({ id: Schema.String, name: Schema.String }),
        Result: UserSchema,
        execute: ({ id, name }) => sql`UPDATE users SET name = ${name} WHERE id = ${id} RETURNING id, "orgId", name`
      })
      return handlers.handleAll({
        rename: ({ params, payload }) =>
          rename({ id: params.id, name: payload.name }).pipe(
            Effect.catchTag("NoSuchElementError", () => Effect.fail(new UserNotFound({ id: params.id }))),
            Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
          )
      })
    })
  )
