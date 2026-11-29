import { AppApi } from "@warp/example-todo-shared/Domain"
import { type User, UserNotFound } from "@warp/example-todo-shared/DomainSchema"
import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlModel, SqlSchema } from "effect/sql"
import { UserRecord } from "./users-api.schema.ts"

const toUser = ({ id, orgId, name }: UserRecord): User => ({ id, orgId, name })

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "users",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const repo = yield* SqlModel.makeRepository(UserRecord, {
        tableName: "users",
        idColumn: "id",
        spanPrefix: "Users"
      })
      const byOrg = SqlSchema.findAll({
        Request: Schema.String,
        Result: UserRecord,
        execute: (orgId) => sql`SELECT * FROM users WHERE "orgId" = ${orgId} ORDER BY id`
      })
      return handlers.handleAll({
        list: ({ params }) =>
          byOrg(params.orgId).pipe(
            Effect.map((users) => users.map(toUser)),
            Effect.orDie
          ),
        rename: ({ params, payload }) =>
          repo.findById(params.id).pipe(
            Effect.flatMap((user) => repo.update(UserRecord.update.make({ ...user, name: payload.name }))),
            Effect.map(toUser),
            Effect.catchTag("NoSuchElementError", () => Effect.fail(new UserNotFound({ id: params.id }))),
            Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
          )
      })
    })
  )
