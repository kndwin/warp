import { UserShape } from "@warp/example-todo-shared/domain"
import * as SqlShape from "@warp/server/sql-shape"

export const UserShapeSource = SqlShape.make(UserShape, {
  table: "users",
  whereSql: (sql, params) => sql`"orgId" = ${params.orgId}`
})
