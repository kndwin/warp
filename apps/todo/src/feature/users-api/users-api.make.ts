import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlModel, SqlSchema } from "effect/sql"
import { AppApi } from "../../platform/domain/domain.constant.ts"
import { User, UserNotFound } from "../../platform/domain/domain.schema.ts"

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "users",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const repo = yield* SqlModel.makeRepository(User, { tableName: "users", idColumn: "id", spanPrefix: "Users" })
      const byOrg = SqlSchema.findAll({
        Request: Schema.String,
        Result: User,
        execute: (orgId) => sql`SELECT * FROM users WHERE "orgId" = ${orgId} ORDER BY id`
      })
      return handlers.handleAll({
        list: ({ params }) => byOrg(params.orgId).pipe(Effect.orDie),
        rename: ({ params, payload }) =>
          repo.findById(params.id).pipe(
            Effect.flatMap((user) => repo.update(User.update.make({ ...user, name: payload.name }))),
            Effect.catchTag("NoSuchElementError", () => Effect.fail(new UserNotFound({ id: params.id }))),
            Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
          )
      })
    })
  )
