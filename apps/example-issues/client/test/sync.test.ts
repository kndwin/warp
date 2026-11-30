import { assert, layer } from "@effect/vitest"
import { WarpClient } from "@warp/client/warp-client"
import { Effect, SubscriptionRef } from "effect"
import { SqlClient } from "effect/sql"
import { IssuesApp, labels, openWorkspace, waitFor } from "./issues.fixture.ts"

layer(IssuesApp, { timeout: "60 seconds", excludeTestServices: true })("issues app", (it) => {
  it.effect("syncs issues from an effect-qb shape and joins members from the app's HttpApi", () =>
    Effect.gen(function* () {
      // Arrange
      const { items } = yield* openWorkspace("snapshot")
      // Act
      const result = yield* waitFor(items, (r) => r.status === "ready")
      // Assert
      assert.deepStrictEqual(labels(result.rows), [
        "Add an effect-qb adapter/-/0",
        "Fan out in Postgres/Lin/0",
        "Write the outbox trigger/Sam/1"
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("writes through Warp's /mutations to an effect-qb source and settles on its txid", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { workspace, issues } = yield* openWorkspace("insert")
      // Act
      yield* issues.insert({
        id: `${workspace}-new`,
        projectId: `${workspace}-sync`,
        assigneeId: `${workspace}-sam`,
        title: "Ship two examples",
        closed: false
      })
      // Assert
      const [row] = yield* sql<{ readonly title: string }>`SELECT title FROM issues WHERE id = ${`${workspace}-new`}`
      assert.strictEqual(row?.title, "Ship two examples")
      assert.strictEqual(issues.get(`${workspace}-new`)?.title, "Ship two examples")
    }).pipe(Effect.scoped)
  )

  it.effect("drops an issue moved to another project, decided by effect-qb's filter in Postgres", () =>
    Effect.gen(function* () {
      // Arrange
      const { workspace, issues, items } = yield* openWorkspace("move")
      // Act
      yield* issues.update(`${workspace}-2`, { projectId: `${workspace}-docs` })
      // Assert
      const after = yield* waitFor(items, (r) => r.rows.length === 2)
      assert.deepStrictEqual(labels(after.rows), ["Fan out in Postgres/Lin/0", "Write the outbox trigger/Sam/1"])
      assert.strictEqual(issues.get(`${workspace}-2`), undefined)
    }).pipe(Effect.scoped)
  )

  it.effect("streams a change made in plain SQL to an effect-qb shape", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const { workspace, items } = yield* openWorkspace("plain-sql")
      // Act
      yield* sql`UPDATE issues SET closed = true WHERE id = ${`${workspace}-1`}`
      // Assert
      const after = yield* waitFor(items, (r) => r.rows.filter((x) => x.closed).length === 2)
      assert.deepStrictEqual(labels(after.rows), [
        "Add an effect-qb adapter/-/0",
        "Fan out in Postgres/Lin/1",
        "Write the outbox trigger/Sam/1"
      ])
    }).pipe(Effect.scoped)
  )

  it.effect("reads projects through Warp's snapshot endpoint from an effect-qb source", () =>
    Effect.gen(function* () {
      // Arrange
      const { workspace, projects } = yield* openWorkspace("projects")
      // Act
      const rows = yield* SubscriptionRef.get(projects.rows)
      // Assert
      assert.deepStrictEqual([...rows.values()].map((p) => p.name).toSorted(), ["Docs", "Sync engine"])
      assert.strictEqual(projects.get(`${workspace}-sync`)?.workspaceId, workspace)
    }).pipe(Effect.scoped)
  )

  it.effect("serves a raw SQL source without the columns its contract leaves out", () =>
    Effect.gen(function* () {
      // Arrange
      const { api } = yield* WarpClient
      const { workspace } = yield* openWorkspace("members")
      // Act
      const rows = yield* api.warp.readShape({ params: { name: "members" }, payload: { workspaceId: workspace } })
      // Assert
      assert.deepStrictEqual(rows, [
        { id: `${workspace}-lin`, workspaceId: workspace, name: "Lin" },
        { id: `${workspace}-sam`, workspaceId: workspace, name: "Sam" }
      ])
    }).pipe(Effect.scoped)
  )
})
