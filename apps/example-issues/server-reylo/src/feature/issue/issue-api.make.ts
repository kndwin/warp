import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { IssueRejected } from "@warp/example-issues-shared/domain-schema"
import * as ReyloSql from "@warp/server-reylo/reylo-sql"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { issueById, updateIssue } from "../../platform/query/query.generated.ts"

const reject = (e: unknown) => new IssueRejected({ reason: String(e) })

const bitOf = (value: boolean | undefined) => {
  if (value === undefined) {
    return null
  }
  return Number(value)
}

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "issues",
    Effect.fn(function* (handlers) {
      const reylo = yield* ReyloSql.make()
      return handlers.handleAll({
        update: ({ params, payload }) =>
          Effect.gen(function* () {
            const found = yield* reylo.run(issueById, { id: params.id })
            if (found === null) {
              return yield* new IssueRejected({ reason: `no issue ${params.id}` })
            }
            yield* reylo.run(updateIssue, {
              id: params.id,
              title: payload.title ?? null,
              closed: bitOf(payload.closed),
              projectId: payload.projectId ?? null
            })
          }).pipe(reylo.sql.withTransaction, Effect.mapError(reject))
      })
    })
  )
