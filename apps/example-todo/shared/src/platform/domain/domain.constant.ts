import * as Expr from "@warp/schema/Expr"
import { WarpGroup } from "@warp/schema/Protocol"
import { MutationResultSchema } from "@warp/schema/ProtocolSchema"
import * as Shape from "@warp/schema/Shape"
import * as Table from "@warp/schema/Table"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Todo, TodoPatchSchema, TodoRejected, UserNotFound, UserSchema } from "./domain.schema.ts"

export const TodoTable = Table.make("todos", Todo, { primaryKey: "id", filterable: ["orgId", "done"] })

export const TodoShape = Shape.make("todos", TodoTable, {
  params: { orgId: Schema.String },
  where: (t, p) => Expr.eq(t.orgId, p.orgId),
  columns: ["id", "orgId", "assigneeId", "title", "done"]
})

export const TodosGroup = HttpApiGroup.make("todos").add(
  HttpApiEndpoint.post("create", "/todos", {
    payload: Todo.jsonCreate,
    success: MutationResultSchema,
    error: TodoRejected.pipe(HttpApiSchema.status(400))
  }),
  HttpApiEndpoint.patch("update", "/todos/:id", {
    params: { id: Schema.String },
    payload: TodoPatchSchema,
    success: MutationResultSchema,
    error: TodoRejected.pipe(HttpApiSchema.status(400))
  }),
  HttpApiEndpoint.delete("remove", "/todos/:id", {
    params: { id: Schema.String },
    success: MutationResultSchema,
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
