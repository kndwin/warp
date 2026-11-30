import * as QbSql from "@warp/server-qb/qb-sql"
import { Effect } from "effect"
import { Query } from "effect-qb"
import { ProjectTable } from "./project.constant.ts"

export const CreateProjectsMigration = Effect.gen(function* () {
  const qb = yield* QbSql.make()
  yield* qb.run(Query.createTable(ProjectTable))
})
