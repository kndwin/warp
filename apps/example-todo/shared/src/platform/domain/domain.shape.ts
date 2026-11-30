import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"
import { TodoRowSchema, UserSchema } from "./domain.schema.ts"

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
