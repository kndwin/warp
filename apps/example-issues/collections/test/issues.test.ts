import { assert, layer } from "@effect/vitest"
import { WarpClient } from "@warp/client/warp-client"
import { Effect, SubscriptionRef } from "effect"
import { SqlClient } from "effect/sql"
import { labels, openWorkspace, seeded, waitFor } from "./issues.fixture.ts"
import { servers } from "./servers.fixture.ts"

for (const { name, server, app } of servers) {
  layer(app, { timeout: "60 seconds", excludeTestServices: true })(name, (it) => {
    it.effect("syncs the snapshot and joins members fetched through the app's HttpApi", () =>
      Effect.gen(function* () {
        // Arrange
        const { items } = yield* openWorkspace(server, "snapshot")
        // Act
        const result = yield* waitFor(items, (r) => r.status === "ready")
        // Assert
        assert.deepStrictEqual(labels(result.rows), seeded)
      }).pipe(Effect.scoped)
    )

    it.effect("applies a write before the server answers", () =>
      Effect.gen(function* () {
        // Arrange
        const { workspace, issues } = yield* openWorkspace(server, "optimistic")
        // Act
        yield* Effect.forkChild(issues.update(`${workspace}-2`, { closed: true }))
        yield* Effect.yieldNow
        // Assert
        assert.strictEqual(issues.get(`${workspace}-2`)?.closed, true)
      }).pipe(Effect.scoped)
    )

    it.effect("settles an update the server rewrites, by key", () =>
      Effect.gen(function* () {
        // Arrange
        const { workspace, issues } = yield* openWorkspace(server, "rewrite")
        // Act
        yield* issues.update(`${workspace}-2`, { title: "  Trimmed by the server  " })
        // Assert
        assert.strictEqual(issues.get(`${workspace}-2`)?.title, "Trimmed by the server")
      }).pipe(Effect.scoped)
    )

    it.effect("rolls back a write the database rejects", () =>
      Effect.gen(function* () {
        // Arrange
        const { workspace, issues } = yield* openWorkspace(server, "rollback")
        const before = issues.get(`${workspace}-2`)
        // Act
        const error = yield* Effect.flip(issues.update(`${workspace}-2`, { title: "" }))
        // Assert
        assert.strictEqual(error._tag, "MutationFailed")
        assert.strictEqual(issues.get(`${workspace}-2`), before)
      }).pipe(Effect.scoped)
    )

    it.effect("inserts through Warp's /mutations and settles on its txid", () =>
      Effect.gen(function* () {
        // Arrange
        const sql = yield* SqlClient.SqlClient
        const { workspace, issues } = yield* openWorkspace(server, "insert")
        // Act
        yield* issues.insert({
          id: `${workspace}-new`,
          projectId: `${workspace}-sync`,
          assigneeId: `${workspace}-sam`,
          title: "Run on three servers",
          closed: false
        })
        // Assert
        const [row] = yield* sql<{ readonly title: string }>`SELECT title FROM issues WHERE id = ${`${workspace}-new`}`
        assert.strictEqual(row?.title, "Run on three servers")
        assert.strictEqual(issues.get(`${workspace}-new`)?.title, "Run on three servers")
      }).pipe(Effect.scoped)
    )

    it.effect("deletes through Warp's /mutations, on the server and in every view", () =>
      Effect.gen(function* () {
        // Arrange
        const sql = yield* SqlClient.SqlClient
        const { workspace, issues, items } = yield* openWorkspace(server, "delete")
        // Act
        yield* issues.delete(`${workspace}-1`)
        // Assert
        const rows = yield* sql`SELECT id FROM issues WHERE id = ${`${workspace}-1`}`
        const after = yield* waitFor(items, (r) => r.rows.length === 2)
        assert.strictEqual(rows.length, 0)
        assert.deepStrictEqual(labels(after.rows), ["Add an effect-qb adapter/-/0", "Write the outbox trigger/Sam/1"])
      }).pipe(Effect.scoped)
    )

    it.effect("drops an issue moved to another project, as the source's filter decides", () =>
      Effect.gen(function* () {
        // Arrange
        const { workspace, issues, items } = yield* openWorkspace(server, "move")
        // Act
        yield* issues.update(`${workspace}-2`, { projectId: `${workspace}-docs` })
        // Assert
        const after = yield* waitFor(items, (r) => r.rows.length === 2)
        assert.deepStrictEqual(labels(after.rows), ["Fan out in Postgres/Lin/0", "Write the outbox trigger/Sam/1"])
        assert.strictEqual(issues.get(`${workspace}-2`), undefined)
      }).pipe(Effect.scoped)
    )

    it.effect("streams writes made with plain SQL", () =>
      Effect.gen(function* () {
        // Arrange
        const sql = yield* SqlClient.SqlClient
        const { workspace, items } = yield* openWorkspace(server, "plain-sql")
        // Act
        yield* sql`INSERT INTO issues ${sql.insert({
          id: `${workspace}-sql`,
          projectId: `${workspace}-sync`,
          assigneeId: `${workspace}-lin`,
          title: "Alpha"
        })}`
        yield* sql`UPDATE issues SET closed = true WHERE id = ${`${workspace}-1`}`
        // Assert
        const after = yield* waitFor(items, (r) => r.rows.length === 4 && r.rows.filter((x) => x.closed).length === 2)
        assert.deepStrictEqual(labels(after.rows), [
          "Add an effect-qb adapter/-/0",
          "Alpha/Lin/0",
          "Fan out in Postgres/Lin/1",
          "Write the outbox trigger/Sam/1"
        ])
      }).pipe(Effect.scoped)
    )

    it.effect("replaces a row whose primary key changes", () =>
      Effect.gen(function* () {
        // Arrange
        const sql = yield* SqlClient.SqlClient
        const { workspace, issues, items } = yield* openWorkspace(server, "rekey")
        // Act
        yield* sql`UPDATE issues SET id = ${`${workspace}-renamed`} WHERE id = ${`${workspace}-2`}`
        // Assert
        const after = yield* waitFor(items, (r) => r.rows.some((x) => x.id === `${workspace}-renamed`))
        assert.strictEqual(after.rows.length, 3)
        assert.strictEqual(issues.get(`${workspace}-2`), undefined)
      }).pipe(Effect.scoped)
    )

    it.effect("follows a rename made through the query collection", () =>
      Effect.gen(function* () {
        // Arrange
        const { workspace, members, items } = yield* openWorkspace(server, "rename")
        // Act
        yield* members.update(`${workspace}-sam`, { name: "Samira" })
        // Assert
        const renamed = yield* waitFor(items, (r) => r.rows.some((x) => x.assignee === "Samira"))
        assert.deepStrictEqual(labels(renamed.rows), [
          "Add an effect-qb adapter/-/0",
          "Fan out in Postgres/Lin/0",
          "Write the outbox trigger/Samira/1"
        ])
      }).pipe(Effect.scoped)
    )

    it.effect("reads projects through Warp's snapshot endpoint", () =>
      Effect.gen(function* () {
        // Arrange
        const { workspace, projects } = yield* openWorkspace(server, "projects")
        // Act
        const rows = yield* SubscriptionRef.get(projects.rows)
        // Assert
        assert.deepStrictEqual([...rows.values()].map((p) => p.name).toSorted(), ["Docs", "Sync engine"])
        assert.strictEqual(projects.get(`${workspace}-sync`)?.workspaceId, workspace)
      }).pipe(Effect.scoped)
    )

    it.effect("never sends a column the contract leaves out", () =>
      Effect.gen(function* () {
        // Arrange
        const { api } = yield* WarpClient
        const { workspace } = yield* openWorkspace(server, "members")
        // Act
        const rows = yield* api.warp.readShape({ params: { name: "members" }, payload: { workspaceId: workspace } })
        // Assert
        assert.deepStrictEqual(
          rows.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
          [
            { id: `${workspace}-lin`, workspaceId: workspace, name: "Lin" },
            { id: `${workspace}-sam`, workspaceId: workspace, name: "Sam" }
          ]
        )
      }).pipe(Effect.scoped)
    )

    it.effect("shares one stream between identical shapes, and refuses an unknown one", () =>
      Effect.gen(function* () {
        // Arrange
        const { api } = yield* WarpClient
        const resolve = (projectId: string) =>
          api.warp.resolveShape({ params: { name: "issues" }, payload: { projectId } })
        // Act
        const [a, b, c] = yield* Effect.all([resolve("share"), resolve("share"), resolve("share-other")])
        const error = yield* Effect.flip(api.warp.resolveShape({ params: { name: "nope" }, payload: {} }))
        // Assert
        assert.strictEqual(a.streamUrl, b.streamUrl)
        assert.notStrictEqual(a.streamUrl, c.streamUrl)
        assert.strictEqual(error._tag, "ShapeNotFound")
      })
    )
  })
}
