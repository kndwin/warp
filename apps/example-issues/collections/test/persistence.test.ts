import { assert, layer } from "@effect/vitest"
import { CollectionStore } from "@warp/client/collection-store"
import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import * as QueryCollection from "@warp/client/query-collection"
import { WarpClient } from "@warp/client/warp-client"
import * as Server from "@warp/example-issues-server-sql/server"
import { Effect, Layer, SubscriptionRef } from "effect"
import { FetchHttpClient } from "effect/http"
import { IssueCollection } from "../src/feature/issue/issue.collection.ts"
import { ProjectCollection } from "../src/feature/project/project.collection.ts"
import { AppClient } from "../src/platform/api/app-client.service.ts"
import { makeIssuesApp, sqlite, waitFor } from "./issues.fixture.ts"

const unreachable = "http://127.0.0.1:9"

const Offline = Layer.mergeAll(WarpClient.layer({ baseUrl: unreachable }), AppClient.layer(unreachable)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

layer(makeIssuesApp(Server, sqlite), { timeout: "60 seconds", excludeTestServices: true })("persistence", (it) => {
  it.effect("starts a durable-stream collection from the store while offline", () =>
    Effect.gen(function* () {
      // Arrange
      yield* Server.makeDemoSeed("offline-issues")
      const store = yield* Layer.build(CollectionStore.layerMemory)
      const params = { projectId: "offline-issues-sync" }
      const online = yield* DurableStreamCollection.make(IssueCollection.definition, params).pipe(Effect.provide(store))
      yield* waitFor(SubscriptionRef.changes(online.status), (s) => s === "ready")
      // Act
      const offline = yield* DurableStreamCollection.make(IssueCollection.definition, params).pipe(
        Effect.provide(store),
        Effect.provide(Offline)
      )
      // Assert
      assert.strictEqual(yield* SubscriptionRef.get(offline.status), "cached")
      assert.strictEqual((yield* SubscriptionRef.get(offline.rows)).size, 3)
    }).pipe(Effect.scoped)
  )

  it.effect("starts a query collection from the store while offline", () =>
    Effect.gen(function* () {
      // Arrange
      yield* Server.makeDemoSeed("offline-projects")
      const store = yield* Layer.build(CollectionStore.layerMemory)
      const params = { workspaceId: "offline-projects" }
      const online = yield* QueryCollection.make(ProjectCollection.definition, params).pipe(Effect.provide(store))
      yield* waitFor(SubscriptionRef.changes(online.status), (s) => s === "ready")
      // Act
      const offline = yield* QueryCollection.make(ProjectCollection.definition, params).pipe(
        Effect.provide(store),
        Effect.provide(Offline)
      )
      // Assert
      const names = [...(yield* SubscriptionRef.get(offline.rows)).values()].map((p) => p.name).toSorted()
      assert.strictEqual(yield* SubscriptionRef.get(offline.status), "cached")
      assert.deepStrictEqual(names, ["Docs", "Sync engine"])
    }).pipe(Effect.scoped)
  )
})
