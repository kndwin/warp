import { NodeHttpServer, NodeRuntime } from "@effect/platform-node"
import { PgClient } from "@effect/sql-pg"
import { DurableStreamsServer } from "@warp/server/durable-streams-server"
import { Config, Effect, Layer, Redacted } from "effect"
import { HttpRouter } from "effect/http"
import { createServer } from "node:http"
import * as Server from "./platform/server/server.make.ts"

const Database = Layer.unwrap(
  Effect.gen(function* () {
    const url = yield* Config.Redacted("DATABASE_URL").pipe(
      Config.withDefault(Redacted.make("postgres://warp@localhost:5433/warp_issues_reylo"))
    )
    return PgClient.layer({ url })
  })
)

const Streams = Layer.unwrap(
  Effect.gen(function* () {
    const port = yield* Config.Port("WARP_STREAMS_PORT").pipe(Config.withDefault(4439))
    return DurableStreamsServer.layer({ port })
  })
)

const Setup = Layer.effectDiscard(Effect.andThen(Server.makeMigration(), Server.makeDemoSeed("demo")))

const Api = Layer.unwrap(
  Effect.gen(function* () {
    const streams = yield* DurableStreamsServer
    const port = yield* Config.Port("PORT").pipe(Config.withDefault(3002))
    const publicStreamsUrl = yield* Config.String("WARP_PUBLIC_STREAMS_URL").pipe(
      Config.withDefault("http://localhost:5173/streams")
    )
    return HttpRouter.serve(Server.make({ streamsUrl: streams.url, publicStreamsUrl })).pipe(
      Layer.provide(NodeHttpServer.layer(createServer, { port }))
    )
  })
)

const Main = Api.pipe(Layer.provide(Setup), Layer.provide(Streams), Layer.provide(Database))

Layer.launch(Main).pipe(NodeRuntime.runMain)
