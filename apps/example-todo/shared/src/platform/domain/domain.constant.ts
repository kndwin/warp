import * as Expr from "@warp/schema/expr"
import { WarpGroup } from "@warp/schema/protocol"
import * as Shape from "@warp/schema/shape"
import * as Table from "@warp/schema/table"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Todo, TodoPatchSchema, TodoRejected, UserNotFound, UserSchema } from "./domain.schema.ts"

export const TodoTable = Table.make("todos", Todo, { primaryKey: "id", filterable: ["orgId", "done"] })

export const TodoShape = Shape.make("todos", TodoTable, {
  params: { orgId: Schema.String },
  where: (p) => Expr.eq(TodoTable.orgId, p.orgId),
  columns: [TodoTable.id, TodoTable.orgId, TodoTable.assigneeId, TodoTable.title, TodoTable.done]
})

export const TodosGroup = HttpApiGroup.make("todos").add(
  HttpApiEndpoint.post("create", "/todos", {
    payload: Todo.jsonCreate,
    error: TodoRejected.pipe(HttpApiSchema.status(400))
  }),
  HttpApiEndpoint.patch("update", "/todos/:id", {
    params: { id: Schema.String },
    payload: TodoPatchSchema,
    error: TodoRejected.pipe(HttpApiSchema.status(400))
  }),
  HttpApiEndpoint.delete("remove", "/todos/:id", {
    params: { id: Schema.String },
    error: TodoRejected.pipe(HttpApiSchema.status(400))
  })
)

export const UsersGroup = HttpApiGroup.make("users").add(
  HttpApiEndpoint.get("list", "/orgs/:orgId/users", {
    params: { orgId: Schema.String },
    success: Schema.Array(UserSchema)
  }),
  HttpApiEndpoint.patch("rename", "/users/:id", {
    params: { id: Schema.String },
    payload: Schema.Struct({ name: Schema.String }),
    success: UserSchema,
    error: UserNotFound.pipe(HttpApiSchema.status(404))
  })
)

export const AppApi = HttpApi.make("app").add(TodosGroup).add(UsersGroup).add(WarpGroup)
