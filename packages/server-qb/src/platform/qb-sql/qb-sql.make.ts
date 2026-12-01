import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import type { Query } from "effect-qb"
import * as Pg from "effect-qb/postgres"

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const renderer = Pg.Renderer.make()
    const render = (plan: unknown) =>
      renderer.render(plan as never) as { readonly sql: string; readonly params: ReadonlyArray<unknown> }
    const execute = <P extends Query.QueryPlan<any, any, any, any, any, any, any, any, any, any>>(plan: P) => {
      const rendered = render(plan)
      return sql.unsafe<Query.ResultRow<P>>(rendered.sql, [...rendered.params])
    }
    const run = (plan: unknown) => {
      const rendered = render(plan)
      return sql.unsafe<{ readonly [field: string]: unknown }>(rendered.sql, [...rendered.params])
    }
    return { sql, render, execute, run }
  })
