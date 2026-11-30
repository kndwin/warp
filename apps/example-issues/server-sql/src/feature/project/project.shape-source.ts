import { ProjectShape } from "@warp/example-issues-shared/domain-shape"
import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"

export const ProjectShapeSource = SqlShape.make(ProjectShape, {
  table: "projects",
  where: (row, params) => CollectionExpression.eq(row.workspaceId, params.workspaceId)
})
