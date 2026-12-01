import type { PageSchema } from "../../platform/content/content.schema.ts"

export const serverQbApiPage: typeof PageSchema.Type = {
  title: "@warp/server-qb",
  summary: "Shape sources and queries written with effect-qb's typed tables, on Postgres.",
  sections: [
    {
      heading: "@warp/server-qb/qb-shape",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "QbShape.make",
              signature: `make(shape, {
  table: T & Fits<S, T>
  where: (params: Shape.Params<S>) => Predicate
}): Effect<ShapeSource<S>, never, SqlClient>`,
              text: "A source over an effect-qb table. Fits checks at compile time that the table has a column for every row field, with a type that fits it. where is an effect-qb predicate, so it can use anything effect-qb can express. To match changed rows, QbShape renders the same query over the changed rows instead of the table."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/server-qb/qb-sql",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "QbSql.make",
              signature: "make(): Effect<{ sql; render; execute; run }, never, SqlClient>",
              text: "Runs effect-qb plans through SqlClient, so they join Warp's transactions and pool."
            },
            {
              name: "execute",
              signature: "execute(plan: QueryPlan): Effect<ReadonlyArray<ResultRow<plan>>, SqlError>",
              text: "Renders a plan and runs it, typed by the plan's result row. Use it in handlers, inside ChangeFeed.write."
            },
            {
              name: "render",
              signature: "render(plan): { sql: string; params: ReadonlyArray<unknown> }",
              text: "The SQL a plan renders to, without running it."
            }
          ]
        }
      ]
    }
  ]
}
