import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { SettleStrategy } from "@warp/client/settle-strategy"
import { IssueShape } from "@warp/example-issues-shared/domain-shape"
import { Effect } from "effect"
import { AppClient } from "../../platform/api/app-client.service.ts"

export class IssueCollection extends DurableStreamCollection.Service<IssueCollection>()("issues/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => `issues:${projectId}` },
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.issues.update({ params: { id: key }, payload: patch })
      return SettleStrategy.Key()
    })
}) {}
