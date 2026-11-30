import * as QueryCollection from "@warp/client/query-collection"
import { UserSchema } from "@warp/example-todo-shared/domain-schema"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export class UsersCollection extends QueryCollection.Service<UsersCollection>()("example-todo/Users", {
  getKey: (u: typeof UserSchema.Type) => u.id,
  fetch: ({ orgId }: { readonly orgId: string }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.users.list({ params: { orgId } })
    }),
  refetchInterval: "10 seconds",
  persist: { key: ({ orgId }) => `users:${orgId}`, row: UserSchema },
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.users.rename({ params: { id: key }, payload: { name: patch.name ?? "" } })
    })
}) {}
