import type { PageSchema } from "../../platform/content/content.schema.ts"

const typed = `import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"

export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) =>
    CollectionExpression.eq(row.projectId, params.projectId)
})`

const raw = `export const MemberShapeSource = SqlShape.make(MemberShape, {
  table: "members",
  whereSql: (sql, params) => sql\`"workspaceId" = \${params.workspaceId}\`
})`

const migration = `import { Migrator, SqlClient } from "effect/sql"

export const CreateIssuesMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql\`
    CREATE TABLE issues (
      id text PRIMARY KEY,
      "projectId" text NOT NULL,
      "assigneeId" text,
      title text NOT NULL CHECK (title <> ''),
      closed boolean NOT NULL DEFAULT false
    )\`
})

export const makeMigration = () =>
  Migrator.make<never>({})({
    loader: Migrator.fromRecord({
      "1_create_issues": CreateIssuesMigration,
      "2_warp": WarpServer.makeMigration().pipe(Effect.provide([Shapes, Feed]))
    })
  })`

const handler = `export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "issues",
    Effect.fn(function* (handlers) {
      const sql = yield* SqlClient.SqlClient
      return handlers.handleAll({
        update: ({ params, payload }) =>
          sql\`
            UPDATE issues SET \${sql.update(payload)}
            WHERE id = \${params.id}
          \`.pipe(Effect.asVoid)
      })
    })
  )`

const main = `// or PgClient, MysqlClient
import { SqliteClient } from "@effect/sql-sqlite-node"

const Database = SqliteClient.layer({ filename: "warp-issues.db" })

// match the client
export const Feed = ChangeFeed.sqlite`

export const sqlClientPage: typeof PageSchema.Type = {
  title: "effect/sql",
  summary:
    "SqlShape serves a shape straight from effect/sql's SqlClient: a typed filter or a raw fragment, on Postgres, MySQL or SQLite.",
  sections: [
    {
      heading: "A source in a few lines",
      blocks: [
        {
          _tag: "Text",
          text: "SqlShape.make takes the shape, the table, and a filter. Write the filter with CollectionExpression, typed against the shape's row and params, and Warp compiles it for your database; or write a Statement fragment with whereSql when you need SQL the expression language doesn't have."
        },
        {
          _tag: "Files",
          files: [
            { name: "issue.shape-source.ts", code: typed, language: "ts" },
            { name: "member.shape-source.ts", code: raw, language: "ts" }
          ]
        },
        {
          _tag: "Table",
          columns: ["Database", "Client layer", "Change feed"],
          rows: [
            ["Postgres", "@effect/sql-pg PgClient", "ChangeFeed.postgres"],
            ["MySQL 8", "@effect/sql-mysql2 MysqlClient", "ChangeFeed.mysql"],
            ["SQLite", "@effect/sql-sqlite-node SqliteClient", "ChangeFeed.sqlite"]
          ]
        },
        { _tag: "Code", title: "main.ts", code: main, language: "ts" }
      ]
    },
    {
      heading: "Migrations with Migrator",
      blocks: [
        {
          _tag: "Text",
          text: "The tables are yours. Create them with effect/sql's Migrator, and add Warp's migration last: it installs the change feed's triggers on every table a source reads."
        },
        { _tag: "Code", title: "migrations", code: migration, language: "ts" }
      ]
    },
    {
      heading: "Handlers stay plain",
      blocks: [
        {
          _tag: "Text",
          text: "Your HttpApi handlers write with SqlClient as usual; there is no Warp call in them. The trigger records the change, and the shape's clients get it. The collection that sent the write settles it by key or values."
        },
        { _tag: "Code", title: "issue-api.make.ts", code: handler, language: "ts" }
      ]
    },
    {
      heading: "How it matches",
      blocks: [
        {
          _tag: "Text",
          text: "To snapshot, SqlShape runs SELECT … WHERE filter. To check changed rows, it turns them back into typed rows (jsonb_populate_record on Postgres, JSON_TABLE on MySQL, json_each on SQLite) in a CTE named after the table, and runs the same filter against it, one query per shape per batch."
        }
      ]
    }
  ]
}
