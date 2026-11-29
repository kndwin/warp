/**
 * End to end: Postgres + durable-streams server + Warp/HttpApi server, and a
 * client holding one durable-stream collection (todos) and one query
 * collection (users), joined client-side.
 */
import { DurableStreamTestServer } from "@durable-streams/server"
import { NodeHttpServer } from "@effect/platform-node"
import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Fiber, Layer, Option, Stream, SubscriptionRef } from "effect"
import { FetchHttpClient, HttpRouter, HttpServer } from "effect/http"
import { SqlClient } from "effect/sql"
import { createServer } from "node:http"
import * as DurableStreamCollection from "../src/client/DurableStreamCollection.ts"
import * as QueryCollection from "../src/client/QueryCollection.ts"
import { WarpClient } from "../src/client/WarpClient.ts"
import { AppClient, openTodos, OrgUsers } from "../examples/todo/client.ts"
import { OrgTodos } from "../examples/todo/domain.ts"
import { migrate, ServerLive } from "../examples/todo/server.ts"
import { PgTest } from "./pg.ts"

// ── infrastructure ──────────────────────────────────────────────────

class Streams extends Context.Service<Streams, { readonly url: string }>()("test/Streams") {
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

const Database = Layer.effectDiscard(Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  yield* sql`DROP SCHEMA public CASCADE`
  yield* sql`CREATE SCHEMA public`
  yield* migrate
  yield* sql`INSERT INTO users (id, "orgId", name, "passwordHash") VALUES
    ('u1', 'org1', 'Alice', 'x'), ('u2', 'org1', 'Bob', 'x'), ('u3', 'org2', 'Carol', 'x')`
  yield* sql`INSERT INTO todos (id, "orgId", "assigneeId", title, done) VALUES
    ('t1', 'org1', 'u1', 'Buy milk', false),
    ('t2', 'org1', 'u2', 'Write docs', false),
    ('t3', 'org1', NULL, 'Ship', false),
    ('t4', 'org2', 'u3', 'Other org', false),
    ('t5', 'org1', 'u1', 'Already done', true)`
}))

const Server = Layer.unwrap(Effect.gen(function*() {
  const streams = yield* Streams
  return HttpRouter.serve(ServerLive({ streamsUrl: streams.url }), { disableLogger: true }).pipe(
    Layer.provideMerge(NodeHttpServer.layer(createServer, { port: 0 }))
  )
})).pipe(
  Layer.provideMerge(Database),
  Layer.provideMerge(Streams.layer),
  Layer.provideMerge(PgTest)
)

const Client = Layer.unwrap(Effect.gen(function*() {
  const server = yield* HttpServer.HttpServer
  const address = server.address as { readonly port: number }
  const baseUrl = `http://127.0.0.1:${address.port}`
  return Layer.mergeAll(WarpClient.layer({ baseUrl }), AppClient.layer(baseUrl)).pipe(
    Layer.provideMerge(FetchHttpClient.layer)
  )
}))

const TestLayer = Client.pipe(Layer.provideMerge(Server))

// ── helpers ─────────────────────────────────────────────────────────

const waitFor = <A>(stream: Stream.Stream<A>, predicate: (a: A) => boolean, label: string) =>
  stream.pipe(
    Stream.filter(predicate),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
    Effect.timeoutOrElse({ duration: 5_000, orElse: () => Effect.die(new Error(`timed out waiting for: ${label}`)) })
  )

const titles = (rows: ReadonlyArray<{ readonly title: string; readonly assignee: string | null }>) =>
  rows.map((r) => `${r.title}/${r.assignee ?? "-"}`)

// ── the scenario ────────────────────────────────────────────────────

describe("todo example", () => {
  it.live("syncs, joins, writes optimistically, settles and rolls back", () =>
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient
      const todos = yield* DurableStreamCollection.make(OrgTodos, { orgId: "org1" })
      const users = yield* QueryCollection.make(OrgUsers, { orgId: "org1" })
      const open = openTodos(todos, users)

      // 1. Snapshot + client-side join. t4 is filtered by the server (shape),
      //    t5 by the client (live query `where`).
      const first = yield* waitFor(open, (r) => r.status === "ready" && r.rows.length === 3, "initial sync")
      assert.deepStrictEqual(titles(first.rows), ["Buy milk/Alice", "Ship/-", "Write docs/Bob"])

      // 2. Optimistic write on the durable-stream collection: visible at once,
      //    settled when the change with its txid comes back on the stream.
      const toggle = yield* Effect.forkChild(todos.update("t1", { done: true }))
      yield* Effect.yieldNow
      assert.strictEqual(todos.get("t1")?.done, true, "applied before the server answered")
      yield* Fiber.join(toggle)
      const [dbRow] = yield* sql<{ done: boolean }>`SELECT done FROM todos WHERE id = 't1'`
      assert.strictEqual(dbRow!.done, true)
      const afterToggle = yield* waitFor(open, (r) => r.rows.length === 2, "t1 leaves the open list")
      assert.deepStrictEqual(titles(afterToggle.rows), ["Ship/-", "Write docs/Bob"])

      // 3. Write through the query collection (plain HttpApi); the join follows.
      yield* users.update("u2", { name: "Robert" })
      assert.strictEqual(users.get("u2")?.name, "Robert")
      const renamed = yield* waitFor(open, (r) => r.rows.some((x) => x.assignee === "Robert"), "rename joins")
      assert.deepStrictEqual(titles(renamed.rows), ["Ship/-", "Write docs/Robert"])

      // 4. A write made outside Warp (plain SQL) is captured by the trigger.
      yield* sql`INSERT INTO todos (id, "orgId", "assigneeId", title, done) VALUES ('t6', 'org1', 'u1', 'Alpha', false)`
      const outside = yield* waitFor(open, (r) => r.rows.some((x) => x.id === "t6"), "external insert arrives")
      assert.deepStrictEqual(titles(outside.rows), ["Alpha/Alice", "Ship/-", "Write docs/Robert"])

      // 5. Move-out: the row stops matching the shape, so the client gets a delete.
      yield* sql`UPDATE todos SET "orgId" = 'org2' WHERE id = 't2'`
      yield* waitFor(SubscriptionRef.changes(todos.rows), (rows) => !rows.has("t2"), "t2 moves out")

      // 6. Rollback: the server rejects the write (CHECK constraint), so the
      //    optimistic value is undone and the error surfaces on the Effect.
      const shipBefore = todos.get("t3")
      const rejected = yield* Effect.flip(todos.update("t3", { title: "" }))
      assert.strictEqual(rejected._tag, "MutationFailed")
      assert.strictEqual(todos.get("t3")?.title, "Ship")
      assert.strictEqual(todos.get("t3"), shipBefore, "rolled back to the same object")

      // 7. Optimistic insert with a client-generated key.
      yield* todos.insert({ id: "t7", orgId: "org1", assigneeId: "u2", title: "Beta", done: false })
      const inserted = yield* waitFor(open, (r) => r.rows.some((x) => x.id === "t7"), "insert settles")
      assert.deepStrictEqual(titles(inserted.rows), ["Alpha/Alice", "Beta/Robert", "Ship/-"])

      // 8. Structural sharing: rows the batches didn't touch keep their identity.
      assert.strictEqual(todos.get("t3"), shipBefore)
    }).pipe(Effect.scoped, Effect.provide(TestLayer)))

  it.live("identical shapes share one stream", () =>
    Effect.gen(function*() {
      const { api } = yield* WarpClient
      const a = yield* api.warp.resolveShape({ params: { name: "orgTodos" }, payload: { orgId: "org1" } })
      const b = yield* api.warp.resolveShape({ params: { name: "orgTodos" }, payload: { orgId: "org1" } })
      const c = yield* api.warp.resolveShape({ params: { name: "orgTodos" }, payload: { orgId: "org2" } })
      assert.strictEqual(a.streamUrl, b.streamUrl)
      assert.notStrictEqual(a.streamUrl, c.streamUrl)
      const bad = yield* Effect.flip(api.warp.resolveShape({ params: { name: "nope" }, payload: {} }))
      assert.strictEqual(bad._tag, "ShapeNotFound")
    }).pipe(Effect.scoped, Effect.provide(TestLayer)))
})
