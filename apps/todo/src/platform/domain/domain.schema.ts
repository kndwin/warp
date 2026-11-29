import { Schema } from "effect"
import { Model } from "effect/schema"

export class Todo extends Model.Class<Todo>("Todo")({
  id: Schema.String,
  orgId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  done: Schema.Boolean
}) {}

export class User extends Model.Class<User>("User")({
  id: Schema.String,
  orgId: Schema.String,
  name: Schema.String,
  passwordHash: Model.Sensitive(Schema.String)
}) {}

export class UserNotFound extends Schema.TaggedError<UserNotFound>()("UserNotFound", {
  id: Schema.String
}) {}
