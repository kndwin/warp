import type { PageSchema } from "../../platform/content/content.schema.ts"

const runServer = {
  sql: `pnpm install

# API on :3000, data in warp-issues.db
pnpm --filter @warp/example-issues-server-sql dev`,
  qb: `pnpm install

# needs Postgres; predev runs the effect-db migrations
DATABASE_URL=postgres://warp@localhost:5433/warp_issues_qb \\
  pnpm --filter @warp/example-issues-server-qb dev`,
  reylo: `pnpm install

# needs MySQL 8.0.38+; predev runs reylo migrate deploy
DATABASE_URL=mysql://warp:warp@127.0.0.1:3307/warp_issues_reylo \\
  pnpm --filter @warp/example-issues-server-reylo dev`
}

const runEnv = {
  sql: "",
  qb: "WARP_API_URL=http://127.0.0.1:3001 WARP_STREAMS_URL=http://127.0.0.1:4438 \\\n  ",
  reylo: "WARP_API_URL=http://127.0.0.1:3002 WARP_STREAMS_URL=http://127.0.0.1:4439 \\\n  "
}

const runClient = {
  "effect-ui": { name: "client-effect-ui", url: "http://localhost:5173" },
  react: { name: "client-effect-react", url: "http://localhost:5175" }
}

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

const serverHead = `import { ShapeSources } from "@warp/server/shape-sources"
import * as WarpServer from "@warp/server/warp-server"`

const serverTail = `export const Shapes = ShapeSources.layer([TodoShapeSource])

// once, after your own migrations: install the feed's triggers
export const InstallWarp = WarpServer.makeMigration().pipe(
  Effect.provide([Shapes, Feed])
)

// serve /shapes and /mutations next to your own HttpApi groups
export const Api = HttpApiBuilder.layer(AppApi).pipe(
  Layer.provide(
    WarpServer.make(AppApi, { streamsUrl, publicStreamsUrl: "/streams" })
  ),
  Layer.provide([Shapes, Feed]),
  Layer.provide(Database)
)`

const serverSql = `${serverHead}
import * as SqlShape from "@warp/server/sql-shape"
import * as CollectionExpression from "@warp/schema/collection-expression"
import { ChangeFeed } from "@warp/server/change-feed"
import { SqliteClient } from "@effect/sql-sqlite-node"

const TodoShapeSource = SqlShape.make(TodoShape, {
  table: "todos",
  where: (row, params) => CollectionExpression.eq(row.listId, params.listId)
})

const Database = SqliteClient.layer({ filename: "todos.db" })
const Feed = ChangeFeed.sqlite

${serverTail}`

const serverQbTable = `import { Column, Table } from "effect-qb"

export const TodoTable = Table.make("todos", {
  id: Column.text().pipe(Column.primaryKey),
  listId: Column.text(),
  title: Column.text(),
  done: Column.boolean()
})`

const serverQb = `${serverHead}
import * as QbShape from "@warp/server-qb/qb-shape"
import { ChangeFeed } from "@warp/server/change-feed"
import { PgClient } from "@effect/sql-pg"
import { Query } from "effect-qb"

const TodoShapeSource = QbShape.make(TodoShape, {
  table: TodoTable,
  where: (params) => Query.eq(TodoTable.listId, params.listId)
})

const Database = PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })
const Feed = ChangeFeed.postgres

${serverTail}`

const serverReyloQuery = `select id, listId, title, done
from todos
where listId = :listId`

const serverReylo = `${serverHead}
import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { ChangeFeed } from "@warp/server/change-feed"
import { MysqlClient } from "@effect/sql-mysql2"
import { todosByList } from "./query.generated.ts"

const TodoShapeSource = ReyloShape.make(TodoShape, {
  table: "todos",
  query: todosByList
})

const Database = MysqlClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })
const Feed = ChangeFeed.mysql

${serverTail}`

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

const mountEffectUi = `BrowserHost.mount(TodoList, {}, root).pipe(
  Layer.provide(Collections),
  Layer.launch,
  Effect.runFork
)`

const readEffectUi = `import { Subscription } from "@effect/ui"

export const subscriptions = (def: typeof TodoListDef) =>
  def.subscriptions(() => [
    Subscription.make(
      "todos",
      Stream.unwrap(
        Effect.map(TodoCollection, (todos) =>
          CollectionQuery.from({ todo: todos }).pipe(CollectionQuery.stream)
        )
      ).pipe(Stream.map(({ rows }) => TodoListMessageSchema.Synced({ rows })))
    )
  ])`

const readReact = `import { useAtomValue } from "@effect/atom-react"
import { Atom, AsyncResult } from "effect/reactivity"

const AppRuntimeAtom = Atom.runtime(Collections)

const TodosAtom = AppRuntimeAtom.atom(
  Stream.unwrap(
    Effect.map(TodoCollection, (todos) =>
      CollectionQuery.from({ todo: todos }).pipe(CollectionQuery.stream)
    )
  )
)

export const TodoList = () => {
  const rows = AsyncResult.getOrElse(useAtomValue(TodosAtom), () => ({ rows: [] })).rows
  return <ul>{rows.map(({ todo }) => <li key={todo.id}>{todo.title}</li>)}</ul>
}`

const writeEffectUi = `import { Command } from "@effect/ui"

// effects run in Commands: applied at once, sent to /mutations, settled on its txid
export class AddTodoCommand extends Command.Service<AddTodoCommand>()(
  "todos/AddTodo",
  { args: { title: Schema.String }, success: TodoListMessageSchema }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const todos = yield* TodoCollection
      return ({ title }) =>
        todos
          .insert({ id: crypto.randomUUID(), listId: "inbox", title, done: false })
          .pipe(
            Effect.as(TodoListMessageSchema.Added()),
            Effect.catchTag("MutationFailed", ({ reason }) =>
              Effect.succeed(TodoListMessageSchema.Failed({ reason }))
            )
          )
    })
  )
}`

const writeReact = `import { useAtomSet } from "@effect/atom-react"

// applied at once, sent to /mutations, settled on its txid
const AddTodoAtom = AppRuntimeAtom.fn((title: string) =>
  Effect.flatMap(TodoCollection, (todos) =>
    todos.insert({ id: crypto.randomUUID(), listId: "inbox", title, done: false })
  )
)

export const AddTodo = () => {
  const add = useAtomSet(AddTodoAtom)
  return <button onClick={() => add("Ship it")}>Add</button>
}`

const writeOwnApi = `// or route a write through your own API, and say how to know it's back
export class TodoCollection extends DurableStreamCollection.Service<
  TodoCollection
>()("app/Todo", {
  shape: TodoShape,
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.todos.update({ params: { id: key }, payload: patch })
      return SettleStrategy.Key()
    })
}) {}`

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
        {
          _tag: "Files",
          files: [
            ...(["sql", "qb", "reylo"] as const).map((server) => ({
              name: "server",
              code: runServer[server],
              language: "shell" as const,
              server
            })),
            ...(["effect-ui", "react"] as const).flatMap((client) =>
              (["sql", "qb", "reylo"] as const).map((server) => ({
                name: "client",
                code: `# ${runClient[client].url}\n${runEnv[server]}pnpm --filter @warp/example-issues-${runClient[client].name} dev`,
                language: "shell" as const,
                client,
                server
              }))
            )
          ]
        },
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
        {
          _tag: "Files",
          files: [
            { name: "server.make.ts", code: serverSql, language: "ts", server: "sql" },
            { name: "todo.table.ts", code: serverQbTable, language: "ts", server: "qb" },
            { name: "server.make.ts", code: serverQb, language: "ts", server: "qb" },
            { name: "todos-by-list.sql", code: serverReyloQuery, language: "sql", server: "reylo" },
            { name: "server.make.ts", code: serverReylo, language: "ts", server: "reylo" }
          ]
        }
      ]
    },
    {
      heading: "4. Read it in the client",
      blocks: [
        {
          _tag: "Text",
          text: "A collection is an Effect service. Provide its layer with the shape's params, and it snapshots, follows the shape's stream and saves itself to the device."
        },
        {
          _tag: "Files",
          files: [
            { name: "todo.collection.ts", code: client, language: "ts" },
            { name: "main.ts", code: mountEffectUi, language: "ts", client: "effect-ui" },
            { name: "todo-list.subscription.ts", code: readEffectUi, language: "ts", client: "effect-ui" },
            { name: "todo-list.tsx", code: readReact, language: "ts", client: "react" }
          ]
        }
      ]
    },
    {
      heading: "5. Write to it",
      blocks: [
        {
          _tag: "Text",
          text: "insert, update and delete change the screen at once and roll back if the server rejects the write. By default they go to Warp's /mutations; give the collection a handler to use your own API instead."
        },
        {
          _tag: "Files",
          files: [
            { name: "add-todo.command.ts", code: writeEffectUi, language: "ts", client: "effect-ui" },
            { name: "add-todo.tsx", code: writeReact, language: "ts", client: "react" },
            { name: "todo.collection.ts", code: writeOwnApi, language: "ts" }
          ]
        }
      ]
    }
  ]
}
