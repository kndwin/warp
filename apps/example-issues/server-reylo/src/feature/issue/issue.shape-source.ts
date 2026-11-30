import { IssueShape } from "@warp/example-issues-shared/domain-shape"
import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { issuesByProject } from "../../platform/query/query.generated.ts"

export const IssueShapeSource = ReyloShape.make(IssueShape, { table: "issues", query: issuesByProject })
