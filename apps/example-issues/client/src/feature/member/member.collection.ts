import * as QueryCollection from "@warp/client/query-collection"
import { MemberShape } from "@warp/example-issues-shared/domain-shape"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export class MemberCollection extends QueryCollection.Service<MemberCollection>()("example-issues/Member", {
  shape: MemberShape,
  fetch: ({ workspaceId }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.members.list({ params: { workspaceId } })
    }),
  persist: { key: ({ workspaceId }) => `members:${workspaceId}` }
}) {}
