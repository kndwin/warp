import * as QueryCollection from "@warp/client/query-collection"
import { ProjectShape } from "@warp/example-issues-shared/domain"

export class ProjectCollection extends QueryCollection.Service<ProjectCollection>()("example-issues/Project", {
  shape: ProjectShape,
  refetchInterval: "30 seconds",
  persist: { key: ({ workspaceId }) => `projects:${workspaceId}` }
}) {}
