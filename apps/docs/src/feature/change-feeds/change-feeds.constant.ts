import type { PageSchema } from "../../platform/content/content.schema.ts"

const clientFor = {
  sqlite: `import { SqliteClient } from "@effect/sql-sqlite-node"

const Database = SqliteClient.layer({ filename: "issues.db" })`,
  postgres: `import { PgClient } from "@effect/sql-pg"

const Database = PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })`,
  mysql: `import { MysqlClient } from "@effect/sql-mysql2"

const Database = MysqlClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })`
}

const pickFor = (database: keyof typeof clientFor) => `import { ChangeFeed } from "@warp/server/change-feed"
${clientFor[database]}

// the same layer on every database: it reads the dialect off Database
export const Feed = ChangeFeed.layer

// installs warp_changes and a trigger on every table a source reads
WarpServer.makeMigration().pipe(Effect.provide([Shapes, Feed]), Effect.provide(Database))

// Warp's endpoints read changes from it, and /mutations writes through it
HttpApiBuilder.layer(AppApi).pipe(
  Layer.provide([IssueApi.make(), WarpServer.make(AppApi, config)]),
  Layer.provide([Shapes, Feed]),
  Layer.provide(Database)
)`

const service = `class ChangeFeed extends Context.Service<
  ChangeFeed,
  {
    install: (tables: ReadonlyArray<string>) => Effect<void, SqlError>
    readAfter: (position: number) => Effect<ReadonlyArray<Change>, SqlError>
    snapshot: <A, E, R>(
      read: Effect<A, E, R>
    ) => Effect<{ position: number; value: A }, E | SqlError, R>
    write: <A, E, R>(
      write: Effect<A, E, R>
    ) => Effect<{ txid: string; value: A }, E | SqlError, R>
  }
>()("@warp/server/change-feed") {
  static readonly layer: Layer<ChangeFeed, never, SqlClient>
}`

export const changeFeedsPage: typeof PageSchema.Type = {
  title: "Change feeds",
  summary:
    "A change feed is how Warp learns what changed in your database, in commit order, whoever made the change. It's one layer that runs on whichever SqlClient you give it.",
  sections: [
    {
      heading: "Plug in your SqlClient",
      blocks: [
        {
          _tag: "Text",
          text: "Provide ChangeFeed.layer next to your shape sources, on the SqlClient layer you already have: PgClient from @effect/sql-pg, MysqlClient from @effect/sql-mysql2 or SqliteClient from @effect/sql-sqlite-node. The feed reads the client's dialect and installs the triggers for it, so switching databases means swapping the client layer and nothing else. Everything else in Warp's server talks to the feed, not to a database directly."
        },
        {
          _tag: "Files",
          files: [
            { name: "server.make.ts", code: pickFor("sqlite"), language: "ts", database: "sqlite" },
            { name: "server.make.ts", code: pickFor("postgres"), language: "ts", database: "postgres" },
            { name: "server.make.ts", code: pickFor("mysql"), language: "ts", database: "mysql" }
          ]
        },
        {
          _tag: "Table",
          columns: ["SqlClient", "Commit order", "Transaction id", "Matching"],
          rows: [
            [
              "PgClient",
              "An advisory lock, held from a transaction's first change until it commits",
              "pg_current_xact_id()",
              "jsonb_populate_record CTE"
            ],
            [
              "MysqlClient",
              "Each trigger first updates the warp_tx row, holding its lock until commit",
              "Stamped by Warp through warp_tx",
              "JSON_TABLE CTE"
            ],
            ["SqliteClient", "SQLite has one writer", "Stamped by Warp through warp_tx", "json_each CTE"]
          ]
        }
      ]
    },
    {
      heading: "What it does",
      blocks: [
        {
          _tag: "Table",
          columns: ["Operation", "What it's for"],
          rows: [
            [
              "install",
              "Creates warp_changes and a trigger on each source's table. Each insert, update and delete writes its old and new row there, in the same transaction, so writes made outside Warp sync too."
            ],
            [
              "readAfter",
              "Reads changes after a position, in commit order, never splitting a transaction across pages."
            ],
            ["snapshot", "Reads a new shape's rows and the feed's position together, so no change lands between them."],
            [
              "write",
              "Runs a /mutations write in one transaction and returns its txid, for SettleStrategy.TransactionId."
            ]
          ]
        },
        { _tag: "Code", title: "the service", code: service, language: "ts" }
      ]
    },
    {
      heading: "From a change to a shape",
      blocks: [
        {
          _tag: "Text",
          text: "Warp polls the feed and, for each open shape on the changed table, hands the rows' old and new versions to the shape's source. The source asks the database whether they match its filter, against a CTE that stands in for the table, so collation and NULL rules are exactly the database's. Matched before and after is an update, only after an insert, only before a delete; a primary-key change is a delete of the old key and an insert of the new one."
        },
        {
          _tag: "Text",
          text: "A shape whose fan-out fails, say a row that no longer decodes, is retired on its own with a must-refetch message; its clients take a fresh snapshot, and every other shape carries on."
        }
      ]
    },
    {
      heading: "Writes outside Warp",
      blocks: [
        {
          _tag: "Text",
          text: "Because capture is a trigger, a migration, a cron job or someone at a SQL prompt syncs like any other write. On Postgres those changes carry their real transaction id. On MySQL and SQLite they carry none, since the id is Warp's own; collections that need to settle such writes use Key or Values instead."
        }
      ]
    }
  ]
}
