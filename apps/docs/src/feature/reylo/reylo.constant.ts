import type { PageSchema } from "../../platform/content/content.schema.ts"

const schema = `create table issues (
  id varchar(64) primary key,
  projectId varchar(64) not null,
  assigneeId varchar(64),
  title varchar(255) not null check (title <> ''),
  closed boolean not null default false
);`

const query = `select id, projectId, assigneeId, title, closed
from issues
where projectId = :projectId`

const source = `import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { issuesByProject } from "../../platform/query/query.generated.ts"

export const IssueShapeSource = ReyloShape.make(IssueShape, {
  table: "issues",
  query: issuesByProject
})`

const handler = `import * as ReyloSql from "@warp/server-reylo/reylo-sql"
import {
  memberById,
  renameMember
} from "../../platform/query/query.generated.ts"

const reylo = yield* ReyloSql.make()

rename: ({ params, payload }) =>
  Effect.gen(function* () {
    yield* reylo.run(renameMember, { id: params.id, name: payload.name })
    const member = yield* reylo.run(memberById, { id: params.id })
    if (member === null) {
      return yield* new MemberNotFound({ id: params.id })
    }
    return member
  }).pipe(reylo.sql.withTransaction)`

const commands = `# write a migration from reylo/schema.sql
reylo migrate new create_tables

# apply it to the dev database and lock it
reylo migrate dev

# apply what the lock lists (predev, CI)
reylo migrate deploy

# type every query against the dev database
reylo generate typescript 'src/**/*.sql' \\
  --out src/platform/query/query.generated.ts`

export const reyloPage: typeof PageSchema.Type = {
  title: "reylo",
  summary:
    "ReyloShape serves a shape from a .sql file that reylo types against your live database, on Postgres, MySQL or SQLite, with reylo's own migrations.",
  sections: [
    {
      heading: "SQL first",
      blocks: [
        {
          _tag: "Text",
          text: "Write the schema and each query as SQL. reylo checks every query against a dev database and generates typed Standard Query objects: params, row type, nullability and how many rows come back."
        },
        {
          _tag: "Files",
          files: [
            { name: "reylo/schema.sql", code: schema, language: "sql" },
            { name: "issues-by-project.sql", code: query, language: "sql" },
            { name: "issue.shape-source.ts", code: source, language: "ts" }
          ]
        },
        {
          _tag: "Text",
          text: "ReyloShape.make checks that the query's params and rows fit the shape's contract, from the types reylo inferred. The query's own SQL is the filter: to check changed rows, ReyloShape prepends a CTE named after the table that holds them (jsonb_populate_recordset on Postgres, JSON_TABLE on MySQL, json_each on SQLite), so the query reads them instead of the table."
        }
      ]
    },
    {
      heading: "Handlers with ReyloSql",
      blocks: [
        {
          _tag: "Text",
          text: "ReyloSql runs any Standard Query through effect/sql's SqlClient, inside Warp's transactions and on the same pool, and decodes rows with reylo's own decoder, which turns MySQL's TINYINT(1) into booleans."
        },
        { _tag: "Code", title: "member-api.make.ts", code: handler, language: "ts" },
        {
          _tag: "Text",
          text: "MySQL has no RETURNING, so a write that needs the row back is a write and then a select, in one transaction."
        }
      ]
    },
    {
      heading: "Migrations with reylo",
      blocks: [
        { _tag: "Code", title: "terminal", code: commands, language: "shell" },
        {
          _tag: "Text",
          text: "reylo writes, checks and locks the migrations; Warp's migration, run from the server's Migrator after them, installs the change feed's triggers."
        }
      ]
    },
    {
      heading: "Support",
      blocks: [
        {
          _tag: "Table",
          columns: ["Topic", "Notes"],
          rows: [
            ["Databases", "Postgres and MySQL 8.0.38 or later. The example runs on MySQL with ChangeFeed.mysql."],
            [
              "Queries",
              "A shape's query should read one table with a row-local filter: a join or LIMIT would match against other tables' current state."
            ],
            [
              "Qualified names",
              "A query that names its table with a schema (public.issues) is rejected, since the CTE can't shadow it."
            ]
          ]
        }
      ]
    }
  ]
}
