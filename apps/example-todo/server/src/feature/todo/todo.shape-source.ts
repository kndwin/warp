import { TodoShape } from "@warp/example-todo-shared/domain-shape"
import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"

export const TodoShapeSource = SqlShape.make(TodoShape, {
  table: "todos",
  where: (row, params) => CollectionExpression.eq(row.orgId, params.orgId)
})
