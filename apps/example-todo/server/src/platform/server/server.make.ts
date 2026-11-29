import * as WarpServer from "@warp/server/WarpServer"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient } from "effect/sql"
import * as UsersApi from "../../feature/users-api/users-api.make.ts"
import { AppApi, TodoShape, TodoTable } from "@warp/example-todo-shared/Domain"

export const makeMigration = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`
      CREATE TABLE IF NOT EXISTS users (
        id text PRIMARY KEY,
        "orgId" text NOT NULL,
        name text NOT NULL,
        "passwordHash" text NOT NULL
      )`
    yield* sql`
      CREATE TABLE IF NOT EXISTS todos (
        id text PRIMARY KEY,
        "orgId" text NOT NULL,
        "assigneeId" text,
        title text NOT NULL CHECK (title <> ''),
        done boolean NOT NULL DEFAULT false
      )`
    yield* WarpServer.makeMigration([TodoTable])
  })

export const makeDemoSeed = (orgId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`INSERT INTO users (id, "orgId", name, "passwordHash") VALUES
      ('demo-ada', ${orgId}, 'Ada', 'x'), ('demo-grace', ${orgId}, 'Grace', 'x')
      ON CONFLICT (id) DO NOTHING`
    yield* sql`INSERT INTO todos (id, "orgId", "assigneeId", title, done) VALUES
      ('demo-1', ${orgId}, 'demo-ada', 'Sketch the sync protocol', false),
      ('demo-2', ${orgId}, 'demo-grace', 'Write the outbox trigger', false),
      ('demo-3', ${orgId}, NULL, 'Try the effect-ui client', false)
      ON CONFLICT (id) DO NOTHING`
  })

export const make = (config: { readonly streamsUrl: string; readonly publicStreamsUrl?: string | undefined }) =>
  HttpApiBuilder.layer(AppApi).pipe(
    Layer.provide([
      UsersApi.make(),
      WarpServer.make(AppApi, {
        tables: [TodoTable],
        shapes: [TodoShape],
        streamsUrl: config.streamsUrl,
        publicStreamsUrl: config.publicStreamsUrl
      })
    ]),
    Layer.provide(FetchHttpClient.layer)
  )
