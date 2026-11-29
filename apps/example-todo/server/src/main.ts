import { DurableStreamTestServer } from "@durable-streams/server"
import { NodeHttpServer, NodeRuntime } from "@effect/platform-node"
import { PgClient } from "@effect/sql-pg"
import { Effect, Layer, Redacted } from "effect"
import { HttpRouter } from "effect/http"
import { createServer } from "node:http"
import * as Server from "./platform/server/server.make.ts"

const env = (name: string, fallback: string) => process.env[name] ?? fallback

const streamsPort = Number(env("WARP_STREAMS_PORT", "4437"))

const Streams = Layer.effectDiscard(
  Effect.acquireRelease(
    Effect.promise(async () => {
      const server = new DurableStreamTestServer({ port: streamsPort, host: "127.0.0.1" })
      await server.start()
      return server
    }),
    (server) => Effect.promise(() => server.stop())
  )
)

const Database = PgClient.layer({ url: Redacted.make(env("DATABASE_URL", "postgres://warp@localhost:5433/warp")) })

const Setup = Layer.effectDiscard(Effect.andThen(Server.makeMigration(), Server.makeDemoSeed("demo")))

const Api = HttpRouter.serve(
  Server.make({
    streamsUrl: `http://127.0.0.1:${streamsPort}`,
    publicStreamsUrl: env("WARP_PUBLIC_STREAMS_URL", "http://localhost:5173/streams")
  })
).pipe(Layer.provide(NodeHttpServer.layer(createServer, { port: Number(env("PORT", "3000")) })))

const Main = Api.pipe(Layer.provide(Setup), Layer.provide(Streams), Layer.provide(Database))

Layer.launch(Main).pipe(NodeRuntime.runMain)
