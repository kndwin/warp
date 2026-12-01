import type { PageSchema } from "../../platform/content/content.schema.ts"

const example0 = `-- reylo/queries/issues-by-project.sql
select id, projectId, assigneeId, title, closed
from issues
where projectId = :projectId`

const example1 = `const reylo = yield* ReyloSql.make()

yield* reylo.run(renameMember, { id: params.id, name: payload.name })
const member = yield* reylo.run(memberById, { id: params.id }) // Member | null`

export const serverReyloApiPage: typeof PageSchema.Type = {
  title: "@warp/server-reylo",
  summary: "Shape sources and queries from reylo's typed .sql files, on Postgres, MySQL or SQLite.",
  sections: [
    {
      heading: "@warp/server-reylo/reylo-shape",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "ReyloShape.make",
              example: example0,
              language: "sql",
              signature: `make(shape, {
  table: string
  query: StandardQuery<Shape.Params<S>, ReadonlyArray<Shape.Row<S>>>
}): Effect<ShapeSource<S>, never, SqlClient>`,
              text: "A source from a reylo query. Its params and rows must fit the shape's, which the types check. The query's own SQL is the filter: to match changed rows, ReyloShape prepends a CTE named after the table that holds them, so the query must name the table without a schema."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/server-reylo/reylo-sql",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "ReyloSql.make",
              signature: "make(): Effect<{ sql; rows; run }, never, SqlClient>",
              text: "Runs Standard Queries through SqlClient, inside Warp's transactions and on the same pool."
            },
            {
              name: "run",
              example: example1,
              signature: "run(query: Q, input: InputOf<Q>): Effect<OutputOf<Q>, SqlError>",
              text: "Runs a query and returns its typed output: an array, one row or null, or nothing, by the query's cardinality. Rows go through reylo's decoder where it has one, which turns MySQL's TINYINT(1) into booleans."
            },
            {
              name: "rows",
              signature: "rows(query: Q, input: InputOf<Q>): Effect<ReadonlyArray<Record<string, unknown>>, SqlError>",
              text: "The raw rows, undecoded."
            },
            {
              name: "StandardQuery<Input, Output>",
              signature: '{ "~standard": { query: { text; encode(input); output(rows) } } }',
              text: "The shape reylo's generated queries have. Anything with it can be run or served, not only reylo's."
            }
          ]
        }
      ]
    }
  ]
}
