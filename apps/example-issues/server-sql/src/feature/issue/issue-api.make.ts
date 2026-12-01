import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { IssueRejected } from "@warp/example-issues-shared/domain-schema"
import { Effect, Schema } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlSchema } from "effect/sql"

const reject = (e: unknown) => new IssueRejected({ reason: String(e) })

const stored = (value: unknown) => {
  if (typeof value === "boolean") {
    return Number(value)
  }
  return value
}

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "issues",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      const titleOf = SqlSchema.findOne({
        Request: Schema.String,
        Result: Schema.Struct({ title: Schema.String }),
        execute: (id) => sql`SELECT title FROM issues WHERE id = ${id}`
      })
      return handlers.handleAll({
        update: ({ params, payload }) =>
          Effect.gen(function* () {
            const current = yield* titleOf(params.id)
            const title = (payload.title ?? current.title).trim()
            const patch = Object.fromEntries(Object.entries({ ...payload, title }).map(([k, v]) => [k, stored(v)]))
            yield* sql`UPDATE issues SET ${sql.update(patch)} WHERE id = ${params.id}`
          }).pipe(sql.withTransaction, Effect.mapError(reject))
      })
    })
  )
