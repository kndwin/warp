import { IssueShape } from "@warp/example-issues-shared/domain"
import * as QbShape from "@warp/server-qb/qb-shape"
import { Query } from "effect-qb"
import { IssueTable } from "./issue.constant.ts"

export const IssueShapeSource = QbShape.make(IssueShape, {
  table: IssueTable,
  where: (params) => Query.eq(IssueTable.projectId, params.projectId)
})
