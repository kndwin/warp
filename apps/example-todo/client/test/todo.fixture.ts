import { DurableStreamTestServer } from "@durable-streams/server"
import { NodeHttpServer } from "@effect/platform-node"
import { PgClient } from "@effect/sql-pg"
import * as DurableStreamCollection from "@warp/client/DurableStreamCollection"
import * as QueryCollection from "@warp/client/QueryCollection"
import { WarpClient } from "@warp/client/WarpClient"
import { Context, Effect, Layer, Option, Redacted, Stream } from "effect"
import { FetchHttpClient, HttpRouter, HttpServer } from "effect/http"
import { SqlClient } from "effect/sql"
import { createServer } from "node:http"
import { TodosCollection } from "../src/feature/todo/todo.collection.ts"
import { TodoItemsQuery } from "../src/feature/todo/todo.live-query.ts"
import type { TodoItem } from "../src/feature/todo/todo.schema.ts"
import { UsersCollection } from "../src/feature/user/user.collection.ts"
import { AppClient } from "../src/platform/api/app-client.service.ts"
import * as Server from "@warp/example-todo-server/Server"

const pgUrl = process.env["WARP_PG_URL"] ?? "postgres://warp@localhost:5433/warp_test"

class Streams extends Context.Service<Streams, { readonly url: string }>()("@warp/example-todo-client/test/Streams") {
  static readonly layer = Layer.effect(
    Streams,
    Effect.acquireRelease(
      Effect.promise(async () => {
        const server = new DurableStreamTestServer({ port: 0, longPollTimeout: 2_000 })
        await server.start()
        return server
      }),
      (server) => Effect.promise(() => server.stop())
    ).pipe(Effect.map((server) => Streams.of({ url: server.url })))
  )
}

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
    const streams = yield* Streams
    return HttpRouter.serve(Server.make({ streamsUrl: streams.url }), { disableLogger: true }).pipe(
      Layer.provideMerge(NodeHttpServer.layer(createServer, { port: 0 }))
    )
  })
).pipe(
  Layer.provideMerge(Database),
  Layer.provideMerge(Streams.layer),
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

export const labels = (rows: ReadonlyArray<TodoItem>) =>
  rows.map((r) => `${r.title}/${r.assignee ?? "-"}/${Number(r.done)}`)

export const openOrg = (org: string) =>
  Effect.gen(function* () {
    yield* seedOrg(org)
    const todos = yield* DurableStreamCollection.make(TodosCollection.definition, { orgId: org })
    const users = yield* QueryCollection.make(UsersCollection.definition, { orgId: org })
    const items = TodoItemsQuery(todos, users)
    yield* waitFor(items, (r) => r.status === "ready" && r.rows.length === 4)
    return { org, todos, users, items }
  })
