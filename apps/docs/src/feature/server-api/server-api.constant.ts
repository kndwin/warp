import type { PageSchema } from "../../platform/content/content.schema.ts"

const wiring = `export const Shapes = ShapeSources.layer([IssueShapeSource, MemberShapeSource])
export const Feed = ChangeFeed.postgres

// a migration that installs the feed's triggers on every source's table
WarpServer.makeMigration().pipe(Effect.provide([Shapes, Feed]))

// the protocol's handlers, next to your own
HttpApiBuilder.layer(AppApi).pipe(
  Layer.provide([IssueApi.make(), WarpServer.make(AppApi, { streamsUrl })]),
  Layer.provide([Shapes, Feed]),
  Layer.provide(FetchHttpClient.layer)
)`

export const serverApiPage: typeof PageSchema.Type = {
  title: "@warp/server",
  summary:
    "Shape sources, the change feed, and the services that serve the protocol. Everything runs on effect/sql's SqlClient, so it shares your pool and your transactions.",
  sections: [
    {
      heading: "How the pieces fit",
      blocks: [{ _tag: "Code", title: "server.make.ts", code: wiring, language: "ts" }]
    },
    {
      heading: "@warp/server/warp-server",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "WarpServer.make",
              signature:
                "make(api: HttpApi containing WarpGroup, { streamsUrl: string; publicStreamsUrl?: string }): Layer",
              text: "Handles the protocol's endpoints with Shapes and Mutations. streamsUrl is where the server appends to streams; publicStreamsUrl, if different, is the URL clients read them from. Needs ShapeSources, ChangeFeed, SqlClient and an HttpClient."
            },
            {
              name: "WarpServer.makeMigration",
              signature: "makeMigration(): Effect<void, SqlError, ChangeFeed | ShapeSources>",
              text: "Installs the change feed's tables and triggers for every table a source serves. Run it as a migration after your tables exist."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/server/change-feed",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "ChangeFeed.postgres",
              text: "Triggers write to warp_changes, stamped with pg_current_xact_id. Tracked writes take an advisory lock, so positions commit in order."
            },
            {
              name: "ChangeFeed.mysql",
              text: "Triggers lock a warp_tx row and write to warp_changes; snapshots read in a consistent REPEATABLE READ transaction. Needs MySQL 8.0.38 or later."
            },
            {
              name: "ChangeFeed.sqlite",
              text: "Triggers write to warp_changes, stamped from a warp_tx row. SQLite has one writer, so order is free."
            },
            {
              name: "install",
              signature: "install(tables: ReadonlyArray<string>): Effect<void, SqlError>",
              text: "Creates the feed's tables and a trigger per tracked table. makeMigration calls it."
            },
            {
              name: "readAfter",
              signature: "readAfter(position: number): Effect<ReadonlyArray<Change>, SqlError>",
              text: "The changes after a position, in order. Each has its id (the position), table, op, old and new rows, and txid."
            },
            {
              name: "snapshot",
              signature: "snapshot(read: Effect<A>): Effect<{ position: number; value: A }>",
              text: "Runs a read and returns the feed position it saw, so a stream can start from exactly there."
            },
            {
              name: "write",
              signature: "write(write: Effect<A>): Effect<{ txid: string; value: A }>",
              text: "Runs a write in a tracked transaction and returns its txid. Wrap your own handlers in it to settle by txid."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/server/shape-source",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "ShapeSource.make",
              signature: "make(source: ShapeSource<S>): ShapeSource<S>",
              text: "Builds a source by hand, for when none of the adapters fit."
            },
            {
              name: "ShapeSource<S>",
              signature: `{
  shape: S
  table: string
  snapshot: (params) => Effect<ReadonlyArray<Row>, SqlError>
  matches: (params, rows) => Effect<ReadonlyArray<boolean>, SqlError>
  writes?: Writes<S>
}`,
              text: "snapshot reads the shape's rows. matches gets changed rows, as they were or are, and answers which belong to the shape for these params; it should run the same filter as snapshot, in the database."
            },
            {
              name: "Writes<S>",
              signature: "{ insert(row); update(key, patch); delete(key) }",
              text: "What /mutations runs for this shape. Fail with MutationRejected to refuse a write."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/server/shape-sources",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "ShapeSources.layer",
              signature: "layer(sources: ReadonlyArray<Effect<ShapeSource, never, R>>): Layer<ShapeSources, never, R>",
              text: "Registers the app's sources, by shape name. Their tables are the ones the feed tracks."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/server/sql-shape",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "SqlShape.make",
              signature: `make(shape, {
  table: string
  where: (row: Columns<Row>, params: Params<P>) => Expression
} | {
  table: string
  whereSql: (sql: Statement.Constructor, params) => Statement.Fragment
}): Effect<ShapeSource<S>, never, SqlClient>`,
              text: "A source over a table with effect/sql. where is a CollectionExpression, compiled for Postgres, MySQL or SQLite; whereSql is raw SQL for anything the expression language lacks. Writes are included: insert, update by key, delete by key."
            },
            {
              name: "SqlShape.makeWrites",
              signature: "makeWrites(shape, table): Effect<Writes<S>, never, SqlClient>",
              text: "Just the writes, for a hand-built source."
            }
          ]
        }
      ]
    },
    {
      heading: "Also exported",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "@warp/server/shapes · Shapes",
              text: "Opens shapes, keeps their streams, and fans changes out to them. WarpServer.make provides it."
            },
            {
              name: "@warp/server/mutations · Mutations",
              text: "Runs /mutations through the sources' writes inside ChangeFeed.write. WarpServer.make provides it."
            },
            {
              name: "@warp/server/durable-streams-server · DurableStreamsServer",
              signature: "layer({ port, host?, dataDir?, longPollTimeout? })",
              text: "Runs a durable streams server in the same process, for development and tests."
            },
            {
              name: "@warp/server/table-info · TableInfo.make",
              signature: "make(sql: SqlClient, table: string)",
              text: "Reads a table's column types, so adapters can bind and rebuild rows the database's way (MySQL booleans are TINYINT(1))."
            }
          ]
        }
      ]
    }
  ]
}
