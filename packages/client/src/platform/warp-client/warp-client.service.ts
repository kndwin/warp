import { WarpApi } from "@warp/schema/protocol"
import { Context, Effect, flow, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { HttpApiClient } from "effect/http-api"

export class WarpClient extends Context.Service<
  WarpClient,
  { readonly api: HttpApiClient.ForApi<typeof WarpApi>; readonly resolveUrl: (url: string) => string }
>()("@warp/client/warp-client") {
  static readonly layer = (options: { readonly baseUrl: string }) =>
    Layer.effect(
      WarpClient,
      Effect.gen(function* () {
        const api = yield* HttpApiClient.make(WarpApi, {
          transformClient: HttpClient.mapRequest(flow(HttpClientRequest.prependUrl(options.baseUrl)))
        })
        return WarpClient.of({ api, resolveUrl: (url) => new URL(url, options.baseUrl).href })
      })
    )
}
