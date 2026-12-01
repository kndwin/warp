import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { IssueRejected } from "@warp/example-issues-shared/domain-schema"
import * as QbSql from "@warp/server-qb/qb-sql"
import { Effect } from "effect"
import { Query } from "effect-qb"
import { HttpApiBuilder } from "effect/http-api"
import { IssueTable } from "./issue.table.ts"

const reject = (e: unknown) => new IssueRejected({ reason: String(e) })

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "issues",
    Effect.fn(function* (handlers) {
      const qb = yield* QbSql.make()
      return handlers.handleAll({
        update: ({ params, payload }) =>
          Effect.gen(function* () {
            const [current] = yield* qb.execute(
              Query.select({ title: IssueTable.title }).pipe(
                Query.from(IssueTable),
                Query.where(Query.eq(IssueTable.id, params.id))
              )
            )
            if (current === undefined) {
              return yield* new IssueRejected({ reason: `no issue ${params.id}` })
            }
            const title = (payload.title ?? current.title).trim()
            yield* qb.execute(
              Query.update(IssueTable, { ...payload, title } as never).pipe(
                Query.where(Query.eq(IssueTable.id, params.id))
              )
            )
          }).pipe(qb.sql.withTransaction, Effect.mapError(reject))
      })
    })
  )
