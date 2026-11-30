import { NodeHttpServer } from "@effect/platform-node"
import { PgClient } from "@effect/sql-pg"
import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import * as CollectionQuery from "@warp/client/collection-query"
import * as QueryCollection from "@warp/client/query-collection"
import * as CollectionExpression from "@warp/schema/collection-expression"
import { WarpClient } from "@warp/client/warp-client"
import { DurableStreamsServer } from "@warp/server/durable-streams-server"
import { Effect, Layer, Option, Redacted, Stream } from "effect"
import { FetchHttpClient, HttpRouter, HttpServer } from "effect/http"
import { SqlClient } from "effect/sql"
import { createServer } from "node:http"
import { TodoCollection } from "../src/feature/todo/todo.collection.ts"
import type { TodoItemSchema } from "../src/feature/todo/todo.schema.ts"
import { UserCollection } from "../src/feature/user/user.collection.ts"
import { AppClient } from "../src/platform/api/app-client.service.ts"
import * as Server from "@warp/example-todo-server/server"

const pgUrl = process.env["WARP_PG_URL"] ?? "postgres://warp@localhost:5433/warp_test"

const Database = Layer.effectDiscard(
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`DROP SCHEMA public CASCADE`
    yield* sql`CREATE SCHEMA public`
    yield* Server.makeMigration()
  })
)

const Backend = Layer.unwrap(
  Effect.gen(function* () {
    const streams = yield* DurableStreamsServer
    return HttpRouter.serve(Server.make({ streamsUrl: streams.url }), { disableLogger: true }).pipe(
      Layer.provideMerge(NodeHttpServer.layer(createServer, { port: 0 }))
    )
  })
).pipe(
  Layer.provideMerge(Database),
  Layer.provideMerge(DurableStreamsServer.layer({ port: 0, longPollTimeout: 2_000 })),
  Layer.provideMerge(PgClient.layer({ url: Redacted.make(pgUrl) }))
)

const Clients = Layer.unwrap(
  Effect.gen(function* () {
    const server = yield* HttpServer.HttpServer
    const { port } = server.address as { readonly port: number }
    const baseUrl = `http://127.0.0.1:${port}`
    return Layer.mergeAll(WarpClient.layer({ baseUrl }), AppClient.layer(baseUrl)).pipe(
      Layer.provideMerge(FetchHttpClient.layer)
    )
  })
)

export const TodoApp = Clients.pipe(Layer.provideMerge(Backend))

export const seedOrg = (org: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`INSERT INTO users (id, "orgId", name, "passwordHash") VALUES
      (${`${org}-alice`}, ${org}, 'Alice', 'x'), (${`${org}-bob`}, ${org}, 'Bob', 'x')`
    yield* sql`INSERT INTO todos (id, "orgId", "assigneeId", title, done) VALUES
      (${`${org}-milk`}, ${org}, ${`${org}-alice`}, 'Buy milk', false),
      (${`${org}-docs`}, ${org}, ${`${org}-bob`}, 'Write docs', false),
      (${`${org}-ship`}, ${org}, NULL, 'Ship', false),
      (${`${org}-done`}, ${org}, ${`${org}-alice`}, 'Already done', true),
      (${`${org}-other`}, ${`${org}-elsewhere`}, NULL, 'Other org', false)`
    return org
  })

export const waitFor = <A>(stream: Stream.Stream<A>, predicate: (a: A) => boolean) =>
  stream.pipe(
    Stream.filter(predicate),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
    Effect.timeoutOrElse({ duration: 5_000, orElse: () => Effect.die(new Error("timed out waiting for the stream")) })
  )

export const labels = (rows: ReadonlyArray<typeof TodoItemSchema.Type>) =>
  rows.map((r) => `${r.title}/${r.assignee ?? "-"}/${Number(r.done)}`)

export const openOrg = (org: string) =>
  Effect.gen(function* () {
    yield* seedOrg(org)
    const todos = yield* DurableStreamCollection.make(TodoCollection.definition, { orgId: org })
    const users = yield* QueryCollection.make(UserCollection.definition, { orgId: org })
    const items = CollectionQuery.from({ todo: todos }).pipe(
      CollectionQuery.leftJoin({ user: users }, ({ todo, user }) => CollectionExpression.eq(todo.assigneeId, user.id)),
      CollectionQuery.orderBy(({ todo }) => [todo.done, todo.title]),
      CollectionQuery.select(({ todo, user }): typeof TodoItemSchema.Type => ({
        id: todo.id,
        title: todo.title,
        done: todo.done,
        assignee: user?.name ?? null
      })),
      CollectionQuery.stream
    )
    yield* waitFor(items, (r) => r.status === "ready" && r.rows.length === 4)
    return { org, todos, users, items }
  })
