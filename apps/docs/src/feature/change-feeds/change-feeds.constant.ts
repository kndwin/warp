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
export const Feed = ChangeFeed.layer()

// installs warp_changes and a trigger on every table a source reads
WarpServer.makeMigration().pipe(Effect.provide([Shapes, Feed]), Effect.provide(Database))

// Warp's endpoints read changes from it, and /mutations writes through it
HttpApiBuilder.layer(AppApi).pipe(
  Layer.provide([IssueApi.make(), WarpServer.make(AppApi, config)]),
  Layer.provide([Shapes, Feed]),
  Layer.provide(Database)
)`

const pollFile = `import * as CaptureStrategy from "@warp/server/capture-strategy"

// the default: every 20 ms
export const Feed = ChangeFeed.layer({
  capture: CaptureStrategy.Poll({ schedule: Schedule.spaced("20 millis") })
})

// or 20 ms after a change, doubling to at most a second while idle
export const QuietFeed = ChangeFeed.layer({
  capture: CaptureStrategy.Poll({
    schedule: Schedule.min([Schedule.exponential("20 millis"), Schedule.spaced("1 second")])
  })
})`

const notifyFile = `import * as PostgresCapture from "@warp/server/postgres-capture"

// triggers as before, and a NOTIFY that wakes Warp the moment a write commits
export const Feed = ChangeFeed.layer({
  capture: PostgresCapture.Notify({ fallback: Schedule.spaced("5 seconds") })
})
// Layer<ChangeFeed, never, SqlClient | PgClient>: provide PgClient.layer`

const replicationFile = `import { ChangeLog } from "@warp/server/change-log"
import * as PostgresCapture from "@warp/server/postgres-capture"

// no triggers: Warp reads the write-ahead log through a replication slot
// needs wal_level = logical and a role with REPLICATION
export const Feed = ChangeFeed.layer({
  capture: PostgresCapture.Replication({ slot: "warp", publication: "warp" })
}).pipe(Layer.provide(ChangeLog.layerMemory))
// the changes Warp has read but not yet fanned out live in a ChangeLog`

const electricFile = `import { ChangeLog } from "@warp/server/change-log"
import * as PostgresCapture from "@warp/server/postgres-capture"

// Electric reads the log; Warp follows each table on Electric's HTTP API
export const Feed = ChangeFeed.layer({
  capture: PostgresCapture.Electric({
    url: "http://electric:3000/v1/shape",
    secret: Redacted.make(process.env.ELECTRIC_SECRET)
  })
}).pipe(Layer.provide(ChangeLog.layerMemory))`

const binlogFile = `import { ChangeLog } from "@warp/server/change-log"
import * as MysqlCapture from "@warp/server/mysql-capture"

// no triggers: Warp reads row events from the binlog as a replica would
// needs binlog_format = ROW and REPLICATION SLAVE, REPLICATION CLIENT
export const Feed = ChangeFeed.layer({
  capture: MysqlCapture.Binlog({ serverId: 7406 })
}).pipe(Layer.provide(ChangeLog.layerMemory))
// Layer<ChangeFeed, never, SqlClient | MysqlClient>: provide MysqlClient.layer`

const service = `class ChangeFeed extends Context.Service<
  ChangeFeed,
  {
    install: (tables: ReadonlyArray<string>) => Effect<void, SqlError>
    readAfter: (position: number) => Effect<ReadonlyArray<Change>, SqlError | ChangeLogError>
    snapshot: <A, E, R>(
      read: Effect<A, E, R>
    ) => Effect<{ position: number; value: A }, E | SqlError | ChangeLogError, R>
    write: <A, E, R>(
      write: Effect<A, E, R>
    ) => Effect<{ txid: string; value: A }, E | SqlError, R>
    watch: (tables: ReadonlyArray<string>) => Effect<void>
    release: (position: number) => Effect<void, ChangeLogError>
    follow: <R>(step: Effect<boolean, never, R>) => Effect<never, never, R>
  }
>()("@warp/server/change-feed") {
  static layer<R>(options?: { capture?: CaptureStrategy<R> }): Layer<ChangeFeed, never, SqlClient | R>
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
          text: "Provide ChangeFeed.layer() next to your shape sources, on the SqlClient layer you already have: PgClient from @effect/sql-pg, MysqlClient from @effect/sql-mysql2 or SqliteClient from @effect/sql-sqlite-node. The feed reads the client's dialect and installs the triggers for it, so switching databases means swapping the client layer and nothing else. Everything else in Warp's server talks to the feed, not to a database directly."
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
      heading: "Capture strategies",
      blocks: [
        {
          _tag: "Text",
          text: "A capture strategy decides how changes leave the database and when Warp reads them. Poll works everywhere; the others trade a little setup for less load or real transaction ids. Strategies for one database come from their own entry point and need that database's client, so a mismatch fails to compile."
        },
        {
          _tag: "Table",
          columns: ["Strategy", "Database", "Captures with", "Warp reads", "Outside writes' txid"],
          rows: [
            ["CaptureStrategy.Poll", "All three", "Triggers", "On any Effect Schedule", "Postgres only"],
            ["PostgresCapture.Notify", "Postgres", "Triggers", "When NOTIFY says a write committed", "Yes"],
            ["PostgresCapture.Replication", "Postgres", "The write-ahead log", "As the log streams in", "Yes"],
            [
              "PostgresCapture.Electric",
              "Postgres, through Electric",
              "Electric's replication",
              "As Electric streams each table",
              "Yes"
            ],
            ["MysqlCapture.Binlog", "MySQL", "The binlog", "As row events stream in", "Yes, its GTID"]
          ]
        },
        {
          _tag: "Files",
          files: [
            { name: "poll.ts", code: pollFile, language: "ts" },
            { name: "notify.ts", code: notifyFile, language: "ts" },
            { name: "replication.ts", code: replicationFile, language: "ts" },
            { name: "electric.ts", code: electricFile, language: "ts" },
            { name: "binlog.ts", code: binlogFile, language: "ts" }
          ]
        },
        {
          _tag: "Table",
          columns: ["Strategy", "What to know"],
          rows: [
            [
              "Poll",
              "Warp reads, waits the schedule's next delay, and reads again. A read that finds changes starts the schedule over, and so does every write through /mutations, so a growing schedule stays quick while changes arrive and slows down once they stop. Writes made outside Warp wait at most the schedule's longest delay."
            ],
            [
              "Notify",
              "A statement trigger calls pg_notify, and one pooled connection holds LISTEN. If that connection drops, Warp listens again and reads once; the fallback schedule covers the moment between."
            ],
            [
              "Replication",
              "install sets REPLICA IDENTITY FULL and adds the tables to the publication; Warp creates the slot when it starts and skips to the current position, since shapes start from a fresh snapshot anyway. A slot keeps the log until it's read, so give each server its own slot and drop slots you stop using."
            ],
            [
              "Electric",
              "Warp follows one Electric shape per table, with replica=full for old rows, and decodes Electric's text values through Postgres. Electric owns the slot. If Electric asks Warp to refetch a table, changes since its last offset are skipped and Warp logs a warning."
            ],
            [
              "Binlog",
              "Warp's own writes insert their txid into warp_txids, a BLACKHOLE table that stores nothing but shows up in the binlog, so SettleStrategy.TransactionId settles them; other writes carry their GTID when gtid_mode is on. Each server needs its own serverId."
            ]
          ]
        },
        {
          _tag: "Text",
          text: "Replication, Electric and Binlog keep the changes they have read, until they are fanned out, in a ChangeLog you provide; ChangeLog.layerMemory holds them in the server's memory. A new shape starts from the changes Warp had already read when its snapshot began, so a change may arrive twice; collections apply rows by key, so it lands once."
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
            ["watch", "Starts following the tables Warp serves, for strategies that read them one by one."],
            [
              "release",
              "Says no shape needs changes at or before a position, so in-memory strategies can let them go."
            ],
            ["follow", "Runs Warp's fan-out whenever the capture strategy says there may be changes."],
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
