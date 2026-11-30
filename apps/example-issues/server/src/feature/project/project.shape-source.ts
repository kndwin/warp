import { ProjectShape } from "@warp/example-issues-shared/domain-shape"
import * as QbShape from "@warp/server-qb/qb-shape"
import { Query } from "effect-qb"
import { ProjectTable } from "./project.table.ts"

export const ProjectShapeSource = QbShape.make(ProjectShape, {
  table: ProjectTable,
  where: (params) => Query.eq(ProjectTable.workspaceId, params.workspaceId)
})
