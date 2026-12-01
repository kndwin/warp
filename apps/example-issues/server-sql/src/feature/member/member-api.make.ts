import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { MemberNotFound, MemberRowSchema } from "@warp/example-issues-shared/domain-schema"
import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlSchema } from "effect/sql"

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "members",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const byWorkspace = SqlSchema.findAll({
        Request: Schema.String,
        Result: MemberRowSchema,
        execute: (workspaceId) =>
          sql`SELECT id, "workspaceId", name FROM members WHERE "workspaceId" = ${workspaceId} ORDER BY name`
      })
      const rename = SqlSchema.findOne({
        Request: Schema.Struct({ id: Schema.String, name: Schema.String }),
        Result: MemberRowSchema,
        execute: ({ id, name }) =>
          sql`UPDATE members SET name = ${name} WHERE id = ${id} RETURNING id, "workspaceId", name`
      })
      return handlers.handleAll({
        list: ({ params }) => byWorkspace(params.workspaceId).pipe(Effect.orDie),
        rename: ({ params, payload }) =>
          rename({ id: params.id, name: payload.name }).pipe(
            Effect.catchTag("NoSuchElementError", () => Effect.fail(new MemberNotFound({ id: params.id }))),
            Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
          )
      })
    })
  )
