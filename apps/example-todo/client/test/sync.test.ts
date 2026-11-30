import { assert, layer } from "@effect/vitest"
import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { WarpClient } from "@warp/client/warp-client"
import { SettleStrategy } from "@warp/client/settle-strategy"
import { Effect, SubscriptionRef } from "effect"
import { TodosCollection } from "../src/feature/todo/todo.collection.ts"
import { AppClient } from "../src/platform/api/app-client.service.ts"
import { SqlClient } from "effect/sql"
import { labels, openOrg, TodoApp, waitFor } from "./todo.fixture.ts"

const seeded = ["Buy milk/Alice/0", "Ship/-/0", "Write docs/Bob/0", "Already done/Alice/1"]

layer(TodoApp, { timeout: "60 seconds", excludeTestServices: true })("todo app", (it) => {
  it.effect("syncs the snapshot and joins users client-side", () =>
    Effect.gen(function* () {
      // Arrange
      const { items } = yield* openOrg("snapshot")
      // Act
      const result = yield* waitFor(items, (r) => r.status === "ready")
      // Assert
      assert.deepStrictEqual(labels(result.rows), seeded)
    }).pipe(Effect.scoped)
  )

  it.effect("applies a write before the server answers", () =>
    Effect.gen(function* () {
      // Arrange
      const { org, todos } = yield* openOrg("optimistic")
      // Act
      yield* Effect.forkChild(todos.update(`${org}-milk`, { done: true }))
      yield* Effect.yieldNow
      // Assert
      assert.strictEqual(todos.get(`${org}-milk`)?.done, true)
    }).pipe(Effect.scoped)
  )

  it.effect("settles a write once the server's change arrives", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { org, todos, items } = yield* openOrg("settle")
      // Act
      yield* todos.update(`${org}-done`, { done: false })
      const settled = todos.get(`${org}-done`)?.done
      // Assert
      const [row] = yield* sql<{ readonly done: boolean }>`SELECT done FROM todos WHERE id = ${`${org}-done`}`
      const after = yield* waitFor(items, (r) => r.rows.every((x) => !x.done))
      assert.strictEqual(settled, false)
      assert.strictEqual(row?.done, false)
      assert.deepStrictEqual(labels(after.rows), [
        "Already done/Alice/0",
        "Buy milk/Alice/0",
        "Ship/-/0",
        "Write docs/Bob/0"
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("writes through Warp's /mutations when the definition has no handler", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { org } = yield* openOrg("default-writes")
      const todos = yield* DurableStreamCollection.make(
        DurableStreamCollection.makeDefinition({ shape: TodosCollection.definition.shape }),
        { orgId: org }
      )
      yield* waitFor(SubscriptionRef.changes(todos.status), (status) => status === "ready")
      // Act
      yield* todos.update(`${org}-ship`, { done: true })
      // Assert
      const [row] = yield* sql<{ readonly done: boolean }>`SELECT done FROM todos WHERE id = ${`${org}-ship`}`
      assert.strictEqual(row?.done, true)
      assert.strictEqual(todos.get(`${org}-ship`)?.done, true)
    }).pipe(Effect.scoped)
  )

  it.effect("rolls back a write whose handler never sees its change", () =>
    Effect.gen(function* () {
      // Arrange
      const { org } = yield* openOrg("no-match")
      const todos = yield* DurableStreamCollection.make(
        DurableStreamCollection.makeDefinition({
          shape: TodosCollection.definition.shape,
          settleTimeout: "200 millis",
          onUpdate: () => Effect.succeed(SettleStrategy.Match({ match: () => false }))
        }),
        { orgId: org }
      )
      yield* waitFor(SubscriptionRef.changes(todos.status), (status) => status === "ready")
      // Act
      const error = yield* Effect.flip(todos.update(`${org}-ship`, { done: true }))
      // Assert
      assert.strictEqual(error._tag, "MutationFailed")
      assert.strictEqual(todos.get(`${org}-ship`)?.done, false)
    }).pipe(Effect.scoped)
  )

  it.effect("drops a write's optimistic value when its handler returns None", () =>
    Effect.gen(function* () {
      // Arrange
      const { org } = yield* openOrg("settle-none")
      const todos = yield* DurableStreamCollection.make(
        DurableStreamCollection.makeDefinition({
          shape: TodosCollection.definition.shape,
          onUpdate: () => Effect.succeed(SettleStrategy.None())
        }),
        { orgId: org }
      )
      yield* waitFor(SubscriptionRef.changes(todos.status), (status) => status === "ready")
      // Act
      yield* todos.update(`${org}-ship`, { done: true })
      // Assert
      assert.strictEqual(todos.get(`${org}-ship`)?.done, false)
    }).pipe(Effect.scoped)
  )

  it.effect("settles a write the server rewrites when settling by key", () =>
    Effect.gen(function* () {
      // Arrange
      const { org } = yield* openOrg("rewrite-key")
      const api = yield* AppClient
      const todos = yield* DurableStreamCollection.make(
        DurableStreamCollection.makeDefinition({
          shape: TodosCollection.definition.shape,
          onUpdate: ({ key, patch }) =>
            api.todos.update({ params: { id: key }, payload: patch }).pipe(Effect.as(SettleStrategy.Key()))
        }),
        { orgId: org }
      )
      yield* waitFor(SubscriptionRef.changes(todos.status), (status) => status === "ready")
      // Act
      yield* todos.update(`${org}-ship`, { title: "  Ship it  " })
      // Assert
      assert.strictEqual(todos.get(`${org}-ship`)?.title, "Ship it")
    }).pipe(Effect.scoped)
  )

  it.effect("fails a write the server rewrites when settling by values", () =>
    Effect.gen(function* () {
      // Arrange
      const { org } = yield* openOrg("rewrite-values")
      const api = yield* AppClient
      const todos = yield* DurableStreamCollection.make(
        DurableStreamCollection.makeDefinition({
          shape: TodosCollection.definition.shape,
          settleTimeout: "500 millis",
          onUpdate: ({ key, patch }) =>
            api.todos.update({ params: { id: key }, payload: patch }).pipe(Effect.as(SettleStrategy.Values()))
        }),
        { orgId: org }
      )
      yield* waitFor(SubscriptionRef.changes(todos.status), (status) => status === "ready")
      // Act
      const error = yield* Effect.flip(todos.update(`${org}-ship`, { title: "  Ship it  " }))
      // Assert
      assert.strictEqual(error.reason, "no matching change arrived")
    }).pipe(Effect.scoped)
  )

  it.effect("rolls back a write the server rejects", () =>
    Effect.gen(function* () {
      // Arrange
      const { org, todos } = yield* openOrg("rollback")
      const before = todos.get(`${org}-ship`)
      // Act
      const error = yield* Effect.flip(todos.update(`${org}-ship`, { title: "" }))
      // Assert
      assert.strictEqual(error._tag, "MutationFailed")
      assert.strictEqual(todos.get(`${org}-ship`), before)
    }).pipe(Effect.scoped)
  )

  it.effect("deletes a row on the server and in every view", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { org, todos, items } = yield* openOrg("delete")
      // Act
      yield* todos.delete(`${org}-ship`)
      // Assert
      const rows = yield* sql`SELECT id FROM todos WHERE id = ${`${org}-ship`}`
      const after = yield* waitFor(items, (r) => r.rows.length === 3)
      assert.strictEqual(rows.length, 0)
      assert.deepStrictEqual(labels(after.rows), ["Buy milk/Alice/0", "Write docs/Bob/0", "Already done/Alice/1"])
    }).pipe(Effect.scoped)
  )

  it.effect("follows a rename made through the query collection", () =>
    Effect.gen(function* () {
      // Arrange
      const { org, users, items } = yield* openOrg("rename")
      // Act
      yield* users.update(`${org}-bob`, { name: "Robert" })
      // Assert
      const renamed = yield* waitFor(items, (r) => r.rows.some((x) => x.assignee === "Robert"))
      assert.deepStrictEqual(labels(renamed.rows), [
        "Buy milk/Alice/0",
        "Ship/-/0",
        "Write docs/Robert/0",
        "Already done/Alice/1"
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("captures a write made with plain SQL", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { org, items } = yield* openOrg("external")
      // Act
      yield* sql`INSERT INTO todos (id, "orgId", "assigneeId", title, done)
        VALUES (${`${org}-alpha`}, ${org}, ${`${org}-alice`}, 'Alpha', false)`
      // Assert
      const result = yield* waitFor(items, (r) => r.rows.length === 5)
      assert.deepStrictEqual(labels(result.rows), ["Alpha/Alice/0", ...seeded])
    }).pipe(Effect.scoped)
  )

  it.effect("removes a row that moves out of the shape", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { org, todos } = yield* openOrg("move-out")
      // Act
      yield* sql`UPDATE todos SET "orgId" = 'nowhere' WHERE id = ${`${org}-docs`}`
      // Assert
      const rows = yield* waitFor(SubscriptionRef.changes(todos.rows), (r) => !r.has(`${org}-docs`))
      assert.isFalse(rows.has(`${org}-docs`))
    }).pipe(Effect.scoped)
  )

  it.effect("inserts with a key the client generated", () =>
    Effect.gen(function* () {
      // Arrange
      const { org, todos, items } = yield* openOrg("insert")
      // Act
      yield* todos.insert({ id: `${org}-beta`, orgId: org, assigneeId: `${org}-bob`, title: "Beta", done: false })
      // Assert
      const result = yield* waitFor(items, (r) => r.rows.length === 5)
      assert.deepStrictEqual(labels(result.rows), ["Beta/Bob/0", ...seeded])
    }).pipe(Effect.scoped)
  )

  it.effect("keeps the identity of rows a write didn't touch", () =>
    Effect.gen(function* () {
      // Arrange
      const { org, todos } = yield* openOrg("identity")
      const ship = todos.get(`${org}-ship`)
      // Act
      yield* todos.update(`${org}-milk`, { done: true })
      // Assert
      assert.strictEqual(todos.get(`${org}-ship`), ship)
    }).pipe(Effect.scoped)
  )

  it.effect("shares one stream between identical shapes", () =>
    Effect.gen(function* () {
      // Arrange
      const { api } = yield* WarpClient
      const resolve = (orgId: string) => api.warp.resolveShape({ params: { name: "todos" }, payload: { orgId } })
      // Act
      const [a, b, c] = yield* Effect.all([resolve("share"), resolve("share"), resolve("share-other")])
      // Assert
      assert.strictEqual(a.streamUrl, b.streamUrl)
      assert.notStrictEqual(a.streamUrl, c.streamUrl)
    })
  )

  it.effect("answers ShapeNotFound for an unknown shape", () =>
    Effect.gen(function* () {
      // Arrange
      const { api } = yield* WarpClient
      // Act
      const error = yield* Effect.flip(api.warp.resolveShape({ params: { name: "nope" }, payload: {} }))
      // Assert
      assert.strictEqual(error._tag, "ShapeNotFound")
    })
  )
})
