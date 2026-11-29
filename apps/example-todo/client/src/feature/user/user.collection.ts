import * as QueryCollection from "@warp/client/QueryCollection"
import { type User, UserSchema } from "@warp/example-todo-shared/DomainSchema"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export class UsersCollection extends QueryCollection.Service<UsersCollection>()("example-todo/Users", {
  getKey: (u: User) => u.id,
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
