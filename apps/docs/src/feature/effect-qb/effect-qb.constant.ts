import type { PageSchema } from "../../platform/content/content.schema.ts"

const table = `import { Check, Column, Query, Table } from "effect-qb"

export const IssueTable = Table.make("issues", {
  id: Column.text().pipe(Column.primaryKey),
  projectId: Column.text(),
  assigneeId: Column.text().pipe(Column.nullable),
  title: Column.text(),
  closed: Column.boolean().pipe(Column.default(Query.literal(false)))
}).pipe(Check.make("issues_title_check", (table) => Query.neq(table.title, "")))`

const source = `import * as QbShape from "@warp/server-qb/qb-shape"

export const IssueShapeSource = QbShape.make(IssueShape, {
  table: IssueTable,
  where: (params) => Query.eq(IssueTable.projectId, params.projectId)
})`

const config = `import { defineConfig } from "effect-db"

export default defineConfig({
  dialect: "postgres",
  db: { url: process.env["DATABASE_URL"] },
  source: { include: ["../src/**/*.table.ts"] },
  migrations: { dir: "migrations", table: "effect_qb_migrations" }
})`

const migrate = `# diff the *.table.ts files against the last migration
effectdb migrate generate

# apply them (the server's predev runs this)
effectdb migrate up`

const handler = `import * as QbSql from "@warp/server-qb/qb-sql"

const qb = yield* QbSql.make()
const update = Query.update(IssueTable, { ...payload, title }).pipe(
  Query.where(Query.eq(IssueTable.id, params.id))
)
yield* qb.execute(update).pipe(qb.sql.withTransaction)`

export const effectQbPage: typeof PageSchema.Type = {
  title: "effect-qb",
  summary:
    "QbShape serves a shape from an effect-qb table and query, with the row checked against the table at compile time and migrations by effect-db.",
  sections: [
    {
      heading: "Table first",
      blocks: [
        {
          _tag: "Text",
          text: "Describe the table once with effect-qb. The same table drives the shape's source, the handlers' queries and the migrations."
        },
        {
          _tag: "Files",
          files: [
            { name: "issue.table.ts", code: table, language: "ts" },
            { name: "issue.shape-source.ts", code: source, language: "ts" }
          ]
        },
        {
          _tag: "Text",
          text: "QbShape.make checks that the shape's row fits the table: a field the table doesn't have, or a type it can't hold, is a compile error, not a runtime surprise. The filter is an effect-qb expression over the table's columns."
        }
      ]
    },
    {
      heading: "Migrations with effect-db",
      blocks: [
        {
          _tag: "Text",
          text: "effect-db reads the *.table.ts files and writes SQL migrations from them. In the example it lives in server-qb/database, pinned to effect 4.0, which effect-db needs; it only reads the table files, so it doesn't matter that the server itself runs on 4.1."
        },
        {
          _tag: "Files",
          files: [
            { name: "effectdb.config.ts", code: config, language: "ts" },
            { name: "terminal", code: migrate, language: "shell" }
          ]
        },
        {
          _tag: "Text",
          text: "effect-db manages your tables; Warp's own migration, run from the server's Migrator, still installs the change feed's triggers on them."
        }
      ]
    },
    {
      heading: "Handlers with QbSql",
      blocks: [
        {
          _tag: "Text",
          text: "QbSql renders an effect-qb plan to SQL and runs it through effect/sql's SqlClient, so a handler's queries share Warp's transactions and its connection pool."
        },
        { _tag: "Code", title: "issue-api.make.ts", code: handler, language: "ts" }
      ]
    },
    {
      heading: "Support",
      blocks: [
        {
          _tag: "Table",
          columns: ["Topic", "Notes"],
          rows: [
            [
              "Databases",
              "Postgres, MySQL and SQLite: QbSql renders with effect-qb's renderer for the connected database. effect-db's migrations support only Postgres today, so on MySQL or SQLite create the tables another way."
            ],
            [
              "Mixing",
              "A server can use QbShape for some shapes and SqlShape for others; server-qb serves members with SqlShape."
            ],
            [
              "Typing",
              "effect-qb ships TypeScript sources, so the repo type-checks qb packages with a separate tsconfig.qb.json."
            ]
          ]
        }
      ]
    }
  ]
}
