import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { MemberRowSchema } from "@warp/example-issues-shared/domain-schema"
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
      return handlers.handleAll({
        list: ({ params }) => byWorkspace(params.workspaceId).pipe(Effect.orDie)
      })
    })
  )
