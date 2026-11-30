import { AppApi } from "@warp/example-todo-shared/domain-http-api"
import { ShapeSources } from "@warp/server/shape-sources"
import * as WarpServer from "@warp/server/warp-server"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Migrator, SqlClient } from "effect/sql"
import * as TodoApi from "../../feature/todo/todo-api.make.ts"
import { TodoShapeSource } from "../../feature/todo/todo.shape-source.ts"
import { CreateTodosMigration } from "../../feature/todo/todo.migration.ts"
import * as UserApi from "../../feature/user/user-api.make.ts"
import { CreateUsersMigration } from "../../feature/user/user.migration.ts"
import { UserShapeSource } from "../../feature/user/user.shape-source.ts"

export const Shapes = ShapeSources.layer([TodoShapeSource, UserShapeSource])

export const makeMigration = () =>
  Migrator.make<never>({})({
    loader: Migrator.fromRecord({
      "1_create_users": CreateUsersMigration,
      "2_create_todos": CreateTodosMigration,
      "3_warp_outbox": WarpServer.makeMigration().pipe(Effect.provide(Shapes))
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
        streamsUrl: config.streamsUrl,
        publicStreamsUrl: config.publicStreamsUrl
      })
    ]),
    Layer.provide(Shapes),
    Layer.provide(FetchHttpClient.layer)
  )
