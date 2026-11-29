import { Context, Effect, flow, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { HttpApiClient } from "effect/http-api"
import type { Collection } from "../../src/client/Collection.ts"
import * as LiveQuery from "../../src/client/LiveQuery.ts"
import * as QueryCollection from "../../src/client/QueryCollection.ts"
import * as Expr from "../../src/schema/Expr.ts"
import type * as Shape from "../../src/schema/Shape.ts"
import { AppApi, type OrgTodos, type User } from "./domain.ts"

export class AppClient extends Context.Service<AppClient, HttpApiClient.ForApi<typeof AppApi>>()("todo/AppClient") {
  static readonly layer = (baseUrl: string) =>
    Layer.effect(
      AppClient,
      HttpApiClient.make(AppApi, {
        transformClient: HttpClient.mapRequest(flow(HttpClientRequest.prependUrl(baseUrl)))
      })
    )
}

type UserJson = typeof User.json.Type

/** Users come from a plain HttpApi endpoint; writes settle on the response. */
export const OrgUsers = QueryCollection.define({
  getKey: (u: UserJson) => u.id,
  fetch: ({ orgId }: { readonly orgId: string }) =>
    Effect.gen(function*() {
      const api = yield* AppClient
      return yield* api.users.list({ params: { orgId } })
    }),
  onUpdate: ({ key, patch }) =>
    Effect.gen(function*() {
      const api = yield* AppClient
      return yield* api.users.rename({ params: { id: key }, payload: { name: patch.name! } })
    })
})

/** Open todos with their assignee's name: a client-side join across both collection types. */
export const openTodos = (
  todos: Collection<Shape.Row<typeof OrgTodos>, any, any>,
  users: Collection<UserJson, any, any>
) =>
  LiveQuery.make({
    from: { t: todos },
    join: {
      with: { u: users },
      on: (c) => Expr.eq(c.t.assigneeId, c.u.id),
      kind: "left"
    },
    where: (c) => Expr.eq(c.t.done, false),
    orderBy: (c) => [c.t.title],
    select: ({ t, u }) => ({ id: t.id, title: t.title, assignee: u?.name ?? null })
  })
