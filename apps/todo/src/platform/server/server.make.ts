import * as WarpServer from "@warp/server/WarpServer"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { SqlClient } from "effect/sql"
import * as UsersApi from "../../feature/users-api/users-api.make.ts"
import { AppApi, OrgTodos, Todos } from "../domain/domain.constant.ts"

export const makeMigration = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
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
    yield* WarpServer.makeMigration([Todos])
  })

export const make = (config: { readonly streamsUrl: string }) =>
  HttpApiBuilder.layer(AppApi).pipe(
    Layer.provide([
      UsersApi.make(),
      WarpServer.make(AppApi, { tables: [Todos], shapes: [OrgTodos], streamsUrl: config.streamsUrl })
    ]),
    Layer.provide(FetchHttpClient.layer)
  )
