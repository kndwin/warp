/**
 * The smallest domain that exercises both collection types and a join:
 *
 * - `todos` sync through Warp (outbox trigger → durable stream per shape)
 * - `users` are a plain HttpApi, cached client-side by a QueryCollection
 */
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Model } from "effect/schema"
import * as Expr from "../../src/schema/Expr.ts"
import { WarpGroup } from "../../src/schema/Protocol.ts"
import * as Shape from "../../src/schema/Shape.ts"
import * as Table from "../../src/schema/Table.ts"

// ── todos: durable-stream backed ────────────────────────────────────

export class Todo extends Model.Class<Todo>("Todo")({
  id: Schema.String, // client-generated, so optimistic inserts have a key
  orgId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  done: Schema.Boolean
}) {}

export const Todos = Table.make("todos", Todo, {
  primaryKey: "id",
  filterable: ["orgId", "done"]
})

export const OrgTodos = Shape.define("orgTodos", Todos, {
  params: { orgId: Schema.String },
  where: (t, p) => Expr.eq(t.orgId, p.orgId),
  columns: ["id", "orgId", "assigneeId", "title", "done"]
})

// ── users: plain HttpApi ────────────────────────────────────────────

export class User extends Model.Class<User>("User")({
  id: Schema.String,
  orgId: Schema.String,
  name: Schema.String,
  passwordHash: Model.Sensitive(Schema.String) // never on the wire
}) {}

export class UserNotFound extends Schema.TaggedError<UserNotFound>()("UserNotFound", {
  id: Schema.String
}) {}

export class UsersGroup extends HttpApiGroup.make("users")
  .add(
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
{}

/** The app's API: its own groups plus Warp's sync endpoints. */
export class AppApi extends HttpApi.make("app").add(UsersGroup).add(WarpGroup) {}
