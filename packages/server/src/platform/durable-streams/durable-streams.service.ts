import { DurableStreamTestServer } from "@durable-streams/server"
import { Context, Effect, Layer } from "effect"

export class DurableStreamsServer extends Context.Service<DurableStreamsServer, { readonly url: string }>()(
  "@warp/server/durable-streams-server"
) {
  static readonly layer = (options: {
    readonly port: number
    readonly host?: string
    readonly dataDir?: string
    readonly longPollTimeout?: number
  }) =>
    Layer.effect(
      DurableStreamsServer,
      Effect.acquireRelease(
        Effect.promise(async () => {
          const server = new DurableStreamTestServer({ host: "127.0.0.1", ...options })
          await server.start()
          return server
        }),
        (server) => Effect.promise(() => server.stop())
      ).pipe(Effect.map((server) => DurableStreamsServer.of({ url: server.url })))
    )
}
