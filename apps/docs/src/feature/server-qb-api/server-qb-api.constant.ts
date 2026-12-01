import type { PageSchema } from "../../platform/content/content.schema.ts"

const example0 = `export const IssueTable = Table.make("issues", {
  id: Column.text().pipe(Column.primaryKey),
  projectId: Column.text(),
  assigneeId: Column.text().pipe(Column.nullable),
  title: Column.text(),
  closed: Column.boolean()
})

export const IssueShapeSource = QbShape.make(IssueShape, {
  table: IssueTable,
  where: (params) => Query.eq(IssueTable.projectId, params.projectId)
})`

const example1 = `const qb = yield* QbSql.make()
const [current] = yield* qb.execute(
  Query.select({ title: IssueTable.title }).pipe(
    Query.from(IssueTable),
    Query.where(Query.eq(IssueTable.id, params.id))
  )
)`

export const serverQbApiPage: typeof PageSchema.Type = {
  title: "@warp/server-qb",
  summary: "Shape sources and queries written with effect-qb's typed tables, on Postgres, MySQL or SQLite.",
  sections: [
    {
      heading: "@warp/server-qb/qb-shape",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "QbShape.make",
              example: example0,
              signature: `make(shape, {
  table: T & Fits<S, T>
  where: (params: Shape.Params<S>) => Predicate
}): Effect<ShapeSource<S>, never, SqlClient>`,
              text: "A source over an effect-qb table. Fits checks at compile time that the table has a column for every row field, with a type that fits it. where is an effect-qb predicate, so it can use anything effect-qb can express. To match changed rows, QbShape renders the same query over the changed rows instead of the table. QbSql renders with effect-qb's renderer for the database the SqlClient is connected to."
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
              example: example1,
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
