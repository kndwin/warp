import * as QbSql from "@warp/server-qb/qb-sql"
import { Effect } from "effect"
import { Query } from "effect-qb"
import { IssueTable } from "./issue.constant.ts"

export const CreateIssuesMigration = Effect.gen(function* () {
  const qb = yield* QbSql.make()
  yield* qb.run(Query.createTable(IssueTable))
})
