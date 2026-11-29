import * as QueryCollection from "@warp/client/QueryCollection"
import { Effect } from "effect"
import { AppClient } from "./app-client.service.ts"
import type { User } from "@warp/example-todo-shared/DomainSchema"

type UserJson = typeof User.json.Type

const definition = QueryCollection.makeDefinition({
  getKey: (u: UserJson) => u.id,
  fetch: ({ orgId }: { readonly orgId: string }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.users.list({ params: { orgId } })
    }),
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.users.rename({ params: { id: key }, payload: { name: patch.name ?? "" } })
    })
})

export const make = (params: { readonly orgId: string }) => QueryCollection.make(definition, params)
