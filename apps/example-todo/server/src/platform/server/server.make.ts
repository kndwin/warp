import { AppApi, TodoShape, TodoTable } from "@warp/example-todo-shared/domain"
import * as WarpServer from "@warp/server/warp-server"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Migrator, SqlClient } from "effect/sql"
import * as TodoApi from "../../feature/todo/todo-api.make.ts"
import { CreateTodosMigration } from "../../feature/todo/todo.migration.ts"
import * as UserApi from "../../feature/user/user-api.make.ts"
import { CreateUsersMigration } from "../../feature/user/user.migration.ts"

export const makeMigration = () =>
  Migrator.make<never>({})({
    loader: Migrator.fromRecord({
      "1_create_users": CreateUsersMigration,
      "2_create_todos": CreateTodosMigration,
      "3_warp_outbox": WarpServer.makeMigration([TodoTable])
    })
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
      UserApi.make(),
      TodoApi.make(),
      WarpServer.make(AppApi, {
        tables: [TodoTable],
        shapes: [TodoShape],
        streamsUrl: config.streamsUrl,
        publicStreamsUrl: config.publicStreamsUrl
      })
    ]),
    Layer.provide(FetchHttpClient.layer)
  )
