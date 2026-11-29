import { assert, layer } from "@effect/vitest"
import { WarpClient } from "@warp/client/WarpClient"
import { Effect, SubscriptionRef } from "effect"
import { SqlClient } from "effect/sql"
import { labels, openOrg, TodoApp, waitFor } from "./todo.fixture.ts"

layer(TodoApp, { timeout: "60 seconds", excludeTestServices: true })("todo app", (it) => {
  it.effect("syncs the snapshot and joins users client-side", () =>
    Effect.gen(function* () {
      // Arrange
      const { open } = yield* openOrg("snapshot")
      // Act
      const result = yield* waitFor(open, (r) => r.status === "ready")
      // Assert
      assert.deepStrictEqual(labels(result.rows), ["Buy milk/Alice", "Ship/-", "Write docs/Bob"])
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
      const { org, todos, open } = yield* openOrg("settle")
      // Act
      yield* todos.update(`${org}-milk`, { done: true })
      // Assert
      const [row] = yield* sql<{ readonly done: boolean }>`SELECT done FROM todos WHERE id = ${`${org}-milk`}`
      const after = yield* waitFor(open, (r) => r.rows.length === 2)
      assert.strictEqual(row?.done, true)
      assert.deepStrictEqual(labels(after.rows), ["Ship/-", "Write docs/Bob"])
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

  it.effect("follows a rename made through the query collection", () =>
    Effect.gen(function* () {
      // Arrange
      const { org, users, open } = yield* openOrg("rename")
      // Act
      yield* users.update(`${org}-bob`, { name: "Robert" })
      // Assert
      const renamed = yield* waitFor(open, (r) => r.rows.some((x) => x.assignee === "Robert"))
      assert.deepStrictEqual(labels(renamed.rows), ["Buy milk/Alice", "Ship/-", "Write docs/Robert"])
    }).pipe(Effect.scoped)
  )

  it.effect("captures a write made with plain SQL", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { org, open } = yield* openOrg("external")
      // Act
      yield* sql`INSERT INTO todos (id, "orgId", "assigneeId", title, done)
        VALUES (${`${org}-alpha`}, ${org}, ${`${org}-alice`}, 'Alpha', false)`
      // Assert
      const result = yield* waitFor(open, (r) => r.rows.length === 4)
      assert.deepStrictEqual(labels(result.rows), ["Alpha/Alice", "Buy milk/Alice", "Ship/-", "Write docs/Bob"])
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
      const { org, todos, open } = yield* openOrg("insert")
      // Act
      yield* todos.insert({ id: `${org}-beta`, orgId: org, assigneeId: `${org}-bob`, title: "Beta", done: false })
      // Assert
      const result = yield* waitFor(open, (r) => r.rows.length === 4)
      assert.deepStrictEqual(labels(result.rows), ["Beta/Bob", "Buy milk/Alice", "Ship/-", "Write docs/Bob"])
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
      const resolve = (orgId: string) => api.warp.resolveShape({ params: { name: "orgTodos" }, payload: { orgId } })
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
