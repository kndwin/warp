import { Schema } from "effect"
import { Model } from "effect/schema"

export class Todo extends Model.Class<Todo>("Todo")({
  id: Schema.String,
  orgId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  done: Schema.Boolean
}) {}

export const TodoPatchSchema = Schema.Struct({
  title: Schema.optionalKey(Schema.String),
  done: Schema.optionalKey(Schema.Boolean),
  assigneeId: Schema.optionalKey(Schema.NullOr(Schema.String))
})
export type TodoPatch = typeof TodoPatchSchema.Type

export class TodoRejected extends Schema.TaggedError<TodoRejected>()("TodoRejected", {
  reason: Schema.String
}) {}

export const UserSchema = Schema.Struct({
  id: Schema.String,
  orgId: Schema.String,
  name: Schema.String
})
export type User = typeof UserSchema.Type

export class UserNotFound extends Schema.TaggedError<UserNotFound>()("UserNotFound", {
  id: Schema.String
}) {}
