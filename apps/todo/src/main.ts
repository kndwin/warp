import { NodeHttpServer, NodeRuntime } from "@effect/platform-node"
import { PgClient } from "@effect/sql-pg"
import { Layer, Redacted } from "effect"
import { HttpRouter } from "effect/http"
import { createServer } from "node:http"
import * as Server from "./platform/server/server.make.ts"

const Main = HttpRouter.serve(Server.make({ streamsUrl: process.env["STREAMS_URL"] ?? "http://127.0.0.1:4437" })).pipe(
  Layer.provide(NodeHttpServer.layer(createServer, { port: Number(process.env["PORT"] ?? 3000) })),
  Layer.provide(PgClient.layer({ url: Redacted.make(process.env["DATABASE_URL"] ?? "postgres://localhost/warp") }))
)

Layer.launch(Main).pipe(NodeRuntime.runMain)
