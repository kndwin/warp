import { assert, layer } from "@effect/vitest"
import { CollectionStore } from "@warp/client/collection-store"
import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import * as QueryCollection from "@warp/client/query-collection"
import { WarpClient } from "@warp/client/warp-client"
import { Effect, Layer, SubscriptionRef } from "effect"
import { FetchHttpClient } from "effect/http"
import { TodosCollection } from "../src/feature/todo/todo.collection.ts"
import { UsersCollection } from "../src/feature/user/user.collection.ts"
import { AppClient } from "../src/platform/api/app-client.service.ts"
import { seedOrg, TodoApp, waitFor } from "./todo.fixture.ts"

const unreachable = "http://127.0.0.1:9"

const Offline = Layer.mergeAll(WarpClient.layer({ baseUrl: unreachable }), AppClient.layer(unreachable)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

layer(TodoApp, { timeout: "60 seconds", excludeTestServices: true })("persistence", (it) => {
  it.effect("starts a durable-stream collection from the store while offline", () =>
    Effect.gen(function* () {
      // Arrange
      const org = yield* seedOrg("offline-todos")
      const store = yield* Layer.build(CollectionStore.layerMemory)
      const online = yield* DurableStreamCollection.make(TodosCollection.definition, { orgId: org }).pipe(
        Effect.provide(store)
      )
      yield* waitFor(SubscriptionRef.changes(online.status), (s) => s === "ready")
      // Act
      const offline = yield* DurableStreamCollection.make(TodosCollection.definition, { orgId: org }).pipe(
        Effect.provide(store),
        Effect.provide(Offline)
      )
      // Assert
      assert.strictEqual(yield* SubscriptionRef.get(offline.status), "cached")
      assert.strictEqual((yield* SubscriptionRef.get(offline.rows)).size, 4)
    }).pipe(Effect.scoped)
  )

  it.effect("starts a query collection from the store while offline", () =>
    Effect.gen(function* () {
      // Arrange
      const org = yield* seedOrg("offline-users")
      const store = yield* Layer.build(CollectionStore.layerMemory)
      const online = yield* QueryCollection.make(UsersCollection.definition, { orgId: org }).pipe(Effect.provide(store))
      yield* waitFor(SubscriptionRef.changes(online.status), (s) => s === "ready")
      // Act
      const offline = yield* QueryCollection.make(UsersCollection.definition, { orgId: org }).pipe(
        Effect.provide(store),
        Effect.provide(Offline)
      )
      // Assert
      const names = [...(yield* SubscriptionRef.get(offline.rows)).values()].map((u) => u.name)
      assert.strictEqual(yield* SubscriptionRef.get(offline.status), "cached")
      assert.deepStrictEqual(names, ["Alice", "Bob"])
    }).pipe(Effect.scoped)
  )
})
