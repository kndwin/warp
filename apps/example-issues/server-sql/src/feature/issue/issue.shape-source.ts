import { IssueShape } from "@warp/example-issues-shared/domain-shape"
import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"

export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) => CollectionExpression.eq(row.projectId, params.projectId)
})
