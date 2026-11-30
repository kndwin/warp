import { MemberShape } from "@warp/example-issues-shared/domain-shape"
import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { membersByWorkspace } from "../../platform/query/query.generated.ts"

export const MemberShapeSource = ReyloShape.make(MemberShape, { table: "members", query: membersByWorkspace })
