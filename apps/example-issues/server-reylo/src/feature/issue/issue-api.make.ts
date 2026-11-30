import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { IssueRejected } from "@warp/example-issues-shared/domain-schema"
import * as ReyloSql from "@warp/server-reylo/reylo-sql"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { updateIssue } from "../../platform/query/query.generated.ts"

const reject = (e: unknown) => new IssueRejected({ reason: String(e) })

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "issues",
    Effect.fn(function* (handlers) {
      const reylo = yield* ReyloSql.make()
      return handlers.handleAll({
        update: ({ params, payload }) =>
          Effect.gen(function* () {
            const updated = yield* reylo.run(updateIssue, {
              id: params.id,
              title: payload.title ?? null,
              closed: payload.closed ?? null,
              projectId: payload.projectId ?? null
            })
            if (updated === null) {
              return yield* new IssueRejected({ reason: `no issue ${params.id}` })
            }
          }).pipe(Effect.mapError(reject))
      })
    })
  )
