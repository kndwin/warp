import { AppApi } from "@warp/example-todo-shared/domain"
import { UserNotFound } from "@warp/example-todo-shared/domain-schema"
import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlModel, SqlSchema } from "effect/sql"
import { mapUserRecordToUser } from "./user.pure.map.ts"
import { UserRecord } from "./user.schema.ts"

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
            Effect.map((users) => users.map((userRecord) => mapUserRecordToUser({ userRecord }))),
            Effect.orDie
          ),
        rename: ({ params, payload }) =>
          repo.findById(params.id).pipe(
            Effect.flatMap((user) => repo.update(UserRecord.update.make({ ...user, name: payload.name }))),
            Effect.map((userRecord) => mapUserRecordToUser({ userRecord })),
            Effect.catchTag("NoSuchElementError", () => Effect.fail(new UserNotFound({ id: params.id }))),
            Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
          )
      })
    })
  )
