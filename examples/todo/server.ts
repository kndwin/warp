import { Effect, Layer, Schema } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient, SqlModel, SqlSchema } from "effect/sql"
import * as WarpServer from "../../src/server/WarpServer.ts"
import { AppApi, OrgTodos, Todos, User, UserNotFound } from "./domain.ts"

export const migrate = Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  // Column names match Model field names, so `to_jsonb(row)` is already in
  // the shape of the Model and needs no name mapping.
  yield* sql`
    CREATE TABLE users (
      id text PRIMARY KEY,
      "orgId" text NOT NULL,
      name text NOT NULL,
      "passwordHash" text NOT NULL
    )`
  yield* sql`
    CREATE TABLE todos (
      id text PRIMARY KEY,
      "orgId" text NOT NULL,
      "assigneeId" text,
      title text NOT NULL CHECK (title <> ''),
      done boolean NOT NULL DEFAULT false
    )`
  yield* WarpServer.migrate({ tables: [Todos] })
})

/** Plain HttpApi handlers: `users` are not synced, so `SqlModel` is used as-is. */
const UsersLive = HttpApiBuilder.group(
  AppApi,
  "users",
  Effect.fn(function*(handlers) {
    const sql = yield* SqlClient.SqlClient
    const repo = yield* SqlModel.makeRepository(User, { tableName: "users", idColumn: "id", spanPrefix: "Users" })
    const byOrg = SqlSchema.findAll({
      Request: Schema.String,
      Result: User,
      execute: (orgId) => sql`SELECT * FROM users WHERE "orgId" = ${orgId} ORDER BY id`
    })
    return handlers.handleAll({
      list: ({ params }) => byOrg(params.orgId).pipe(Effect.orDie),
      rename: ({ params, payload }) =>
        repo.findById(params.id).pipe(
          Effect.flatMap((user) => repo.update(User.update.make({ ...user, name: payload.name }))),
          Effect.catchTag("NoSuchElementError", () => Effect.fail(new UserNotFound({ id: params.id }))),
          Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
        )
    })
  })
)

export const ServerLive = (config: { readonly streamsUrl: string }) =>
  HttpApiBuilder.layer(AppApi).pipe(
    Layer.provide([
      UsersLive,
      WarpServer.layer(AppApi, { tables: [Todos], shapes: [OrgTodos], streamsUrl: config.streamsUrl })
    ]),
    Layer.provide(FetchHttpClient.layer)
  )
