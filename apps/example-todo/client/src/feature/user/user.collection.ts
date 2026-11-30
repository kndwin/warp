import * as QueryCollection from "@warp/client/query-collection"
import { UserShape } from "@warp/example-todo-shared/domain-shape"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export class UserCollection extends QueryCollection.Service<UserCollection>()("example-todo/User", {
  shape: UserShape,
  refetchInterval: "10 seconds",
  persist: { key: ({ orgId }) => `users:${orgId}` },
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.users.rename({ params: { id: key }, payload: { name: patch.name ?? "" } })
    })
}) {}
