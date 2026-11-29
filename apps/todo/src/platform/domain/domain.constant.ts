import * as Expr from "@warp/schema/Expr"
import { WarpGroup } from "@warp/schema/Protocol"
import * as Shape from "@warp/schema/Shape"
import * as Table from "@warp/schema/Table"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Todo, User, UserNotFound } from "./domain.schema.ts"

export const Todos = Table.make("todos", Todo, { primaryKey: "id", filterable: ["orgId", "done"] })

export const OrgTodos = Shape.make("orgTodos", Todos, {
  params: { orgId: Schema.String },
  where: (t, p) => Expr.eq(t.orgId, p.orgId),
  columns: ["id", "orgId", "assigneeId", "title", "done"]
})

export const UsersGroup = HttpApiGroup.make("users").add(
  HttpApiEndpoint.get("list", "/orgs/:orgId/users", {
    params: { orgId: Schema.String },
    success: Schema.Array(User.json)
  }),
  HttpApiEndpoint.patch("rename", "/users/:id", {
    params: { id: Schema.String },
    payload: Schema.Struct({ name: Schema.String }),
    success: User.json,
    error: UserNotFound.pipe(HttpApiSchema.status(404))
  })
)

export const AppApi = HttpApi.make("app").add(UsersGroup).add(WarpGroup)
