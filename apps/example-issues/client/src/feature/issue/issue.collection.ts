import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { IssueShape } from "@warp/example-issues-shared/domain-shape"

export class IssueCollection extends DurableStreamCollection.Service<IssueCollection>()("example-issues/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => `issues:${projectId}` }
}) {}
