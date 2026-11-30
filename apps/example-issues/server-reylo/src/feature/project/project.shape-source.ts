import { ProjectShape } from "@warp/example-issues-shared/domain-shape"
import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { projectsByWorkspace } from "../../platform/query/query.generated.ts"

export const ProjectShapeSource = ReyloShape.make(ProjectShape, { table: "projects", query: projectsByWorkspace })
