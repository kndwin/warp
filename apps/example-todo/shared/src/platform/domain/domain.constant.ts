import { WarpGroup } from "@warp/schema/protocol"
import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { TodoPatchSchema, TodoRejected, TodoRowSchema, UserNotFound, UserSchema } from "./domain.schema.ts"

export const TodoShape = Shape.make("todos", {
  params: { orgId: Schema.String },
  row: TodoRowSchema,
  key: "id"
})

export const UserShape = Shape.make("users", {
  params: { orgId: Schema.String },
  row: UserSchema,
  key: "id"
})

export const TodosGroup = HttpApiGroup.make("todos").add(
  HttpApiEndpoint.post("create", "/todos", {
    payload: TodoRowSchema,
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
  HttpApiEndpoint.patch("rename", "/users/:id", {
    params: { id: Schema.String },
    payload: Schema.Struct({ name: Schema.String }),
    success: UserSchema,
    error: UserNotFound.pipe(HttpApiSchema.status(404))
  })
)

export const AppApi = HttpApi.make("app").add(TodosGroup).add(UsersGroup).add(WarpGroup)
