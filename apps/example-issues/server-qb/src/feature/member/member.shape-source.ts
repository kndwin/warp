import { MemberShape } from "@warp/example-issues-shared/domain-shape"
import * as SqlShape from "@warp/server/sql-shape"

export const MemberShapeSource = SqlShape.make(MemberShape, {
  table: "members",
  whereSql: (sql, params) => sql`"workspaceId" = ${params.workspaceId}`
})
