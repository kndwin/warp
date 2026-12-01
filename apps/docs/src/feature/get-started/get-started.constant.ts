import type { PageSchema } from "../../platform/content/content.schema.ts"

const run = `pnpm install

# API :3000, SQLite file warp-issues.db
pnpm --filter @warp/example-issues-server-sql dev

# http://localhost:5173
pnpm --filter @warp/example-issues-client-effect-ui dev`

const shape = `import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"

export const TodoRowSchema = Schema.Struct({
  id: Schema.String,
  listId: Schema.String,
  title: Schema.String,
  done: Schema.Boolean
})

export const TodoShape = Shape.make("todos", {
  params: { listId: Schema.String },
  row: TodoRowSchema,
  key: "id"
})`

const server = `import { ChangeFeed } from "@warp/server/change-feed"
import { ShapeSources } from "@warp/server/shape-sources"
import * as SqlShape from "@warp/server/sql-shape"
import * as WarpServer from "@warp/server/warp-server"
import * as CollectionExpression from "@warp/schema/collection-expression"

const TodoShapeSource = SqlShape.make(TodoShape, {
  table: "todos",
  where: (row, params) => CollectionExpression.eq(row.listId, params.listId)
})

export const Shapes = ShapeSources.layer([TodoShapeSource])
// or ChangeFeed.mysql, ChangeFeed.sqlite
export const Feed = ChangeFeed.postgres

// once, after your own migrations: install the feed's triggers
export const InstallWarp = WarpServer.makeMigration().pipe(
  Effect.provide([Shapes, Feed])
)

// serve /shapes and /mutations next to your own HttpApi groups
export const Api = HttpApiBuilder.layer(AppApi).pipe(
  Layer.provide(
    WarpServer.make(AppApi, { streamsUrl, publicStreamsUrl: "/streams" })
  ),
  Layer.provide([Shapes, Feed])
)`

const client = `import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { CollectionStore } from "@warp/client/collection-store"
import { WarpClient } from "@warp/client/warp-client"

export class TodoCollection extends DurableStreamCollection.Service<
  TodoCollection
>()("app/Todo", {
  shape: TodoShape,
  persist: { key: ({ listId }) => \`todos:\${listId}\` }
}) {}

export const Collections = TodoCollection.layer({ listId: "inbox" }).pipe(
  Layer.provide(WarpClient.layer({ baseUrl: "/api" })),
  Layer.provide(CollectionStore.layerOpfs({ directory: "my-app" })),
  Layer.provide(FetchHttpClient.layer)
)`

const write = `const todos = yield* TodoCollection

// applied at once; sent to Warp's /mutations; settled on its txid
yield* todos.insert({
  id: crypto.randomUUID(),
  listId: "inbox",
  title: "Ship it",
  done: false
})
yield* todos.update(id, { done: true })

// or route a write through your own API, and say how to know it's back
onUpdate: ({ key, patch }) =>
  Effect.gen(function* () {
    yield* api.todos.update({ params: { id: key }, payload: patch })
    return SettleStrategy.Key()
  })`

export const getStartedPage: typeof PageSchema.Type = {
  title: "Get started",
  summary: "Run the example, then build the same three pieces for your own data: a shape, a source and a collection.",
  sections: [
    {
      heading: "1. Run the example",
      blocks: [
        {
          _tag: "Text",
          text: "The issue tracker in apps/example-issues is the quickest way to see Warp work. The SQLite server needs nothing else running; the Postgres and MySQL servers need their database."
        },
        { _tag: "Code", title: "terminal", code: run, language: "shell" },
        {
          _tag: "Text",
          text: "Open the board in two windows. Add, close or move an issue in one and watch the other follow. Stop the server, reload, and the board still opens: the collection saved itself in OPFS."
        }
      ]
    },
    {
      heading: "2. Write a shape",
      blocks: [
        {
          _tag: "Text",
          text: "A shape lives in a package both sides import. It's only Schemas: the params a client asks with, the row it gets, and the key that identifies a row."
        },
        { _tag: "Code", title: "domain.shape.ts", code: shape, language: "ts" }
      ]
    },
    {
      heading: "3. Serve it",
      blocks: [
        {
          _tag: "Text",
          text: "On the server, give the shape a source over your table and pick the change feed for your database. WarpServer.make adds Warp's endpoints to your HttpApi."
        },
        { _tag: "Code", title: "server.make.ts", code: server, language: "ts" }
      ]
    },
    {
      heading: "4. Read it in the client",
      blocks: [
        {
          _tag: "Text",
          text: "A collection is an Effect service. Provide its layer with the shape's params, and it snapshots, follows the shape's stream and saves itself to the device."
        },
        { _tag: "Code", title: "todo.collection.ts", code: client, language: "ts" }
      ]
    },
    {
      heading: "5. Write to it",
      blocks: [
        {
          _tag: "Text",
          text: "insert, update and delete change the screen at once and roll back if the server rejects the write. By default they go to Warp's /mutations; give the collection a handler to use your own API instead."
        },
        { _tag: "Code", title: "writes", code: write, language: "ts" }
      ]
    }
  ]
}
