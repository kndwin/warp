import type { PageSchema } from "../../platform/content/content.schema.ts"

const layout = `apps/example-issues/
  shared/               the contract: row Schemas, shapes, the app's HttpApi
  collections/          collections, the HttpApi client, the board's queries
                        and the e2e suite
  client-effect-ui/     the board in effect-ui, styled with weft       :5173
  client-effect-react/  the same board in React, through Atoms         :5175
  server-sql/           effect/sql on SQLite                           :3000
  server-qb/            effect-qb on Postgres, migrations by effect-db :3001
  server-reylo/         reylo on MySQL, migrations by reylo            :3002`

const react = `export const AppRuntimeAtom = Atom.runtime(Collections)

export const IssueItemsAtom = AppRuntimeAtom.atom(
  Stream.unwrap(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      const members = yield* MemberCollection
      return IssueItemsCollectionQuery({ issues, members }).pipe(
        CollectionQuery.stream
      )
    })
  )
)

const items = useAtomValue(IssueItemsAtom)`

const commands = `pnpm --filter @warp/example-issues-server-sql dev

# effectdb migrate up runs first
pnpm --filter @warp/example-issues-server-qb dev

# reylo migrate deploy runs first
pnpm --filter @warp/example-issues-server-reylo dev
pnpm --filter @warp/example-issues-client-effect-ui dev
pnpm --filter @warp/example-issues-client-effect-react dev`

export const examplesPage: typeof PageSchema.Type = {
  title: "Example: an issue tracker",
  summary:
    "One domain, two clients and three servers, each server on a different database and query layer. Any client works with any server.",
  sections: [
    {
      heading: "What's in it",
      blocks: [
        { _tag: "Code", title: "apps/example-issues", code: layout, language: "plain" },
        {
          _tag: "Text",
          text: "The board lists a project's issues with their assignee's name, joined in the client. You can add an issue, close it, or move it to another project, which moves it out of the board's shape on every screen."
        }
      ]
    },
    {
      heading: "Three servers, one contract",
      blocks: [
        {
          _tag: "Table",
          columns: ["Server", "Database", "Sources", "Migrations", "Handlers"],
          rows: [
            ["server-sql", "SQLite", "SqlShape", "effect's Migrator", "effect/sql"],
            ["server-qb", "Postgres", "QbShape, SqlShape", "effect-db", "effect-qb plans"],
            ["server-reylo", "MySQL", "ReyloShape", "reylo migrate", "reylo .sql queries"]
          ]
        },
        {
          _tag: "Text",
          text: "The suite in collections/test runs unchanged against all three: snapshots, joins, optimistic writes, rollback, settling by key and by txid, moves out of a shape, writes made with plain SQL and primary-key changes."
        }
      ]
    },
    {
      heading: "Two clients, one set of collections",
      blocks: [
        {
          _tag: "Text",
          text: "Both clients use the collections package, so they differ only in their view layer. The effect-ui client subscribes to the board's CollectionQuery and runs writes as Commands; the React client reads the same query through an Atom."
        },
        { _tag: "Code", title: "client-effect-react", code: react, language: "ts" }
      ]
    },
    {
      heading: "Run it",
      blocks: [{ _tag: "Code", title: "terminal", code: commands, language: "shell" }]
    }
  ]
}
