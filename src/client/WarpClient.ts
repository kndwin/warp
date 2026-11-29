import { Context, Effect, flow, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { HttpApiClient } from "effect/http-api"
import { WarpApi } from "../schema/Protocol.ts"

/** The typed client for Warp's endpoints, provided once at the app root. */
export class WarpClient extends Context.Service<WarpClient, {
  readonly api: HttpApiClient.ForApi<typeof WarpApi>
}>()("warp/client/WarpClient") {
  static readonly layer = (options: { readonly baseUrl: string }) =>
    Layer.effect(
      WarpClient,
      Effect.gen(function*() {
        const api = yield* HttpApiClient.make(WarpApi, {
          transformClient: HttpClient.mapRequest(flow(HttpClientRequest.prependUrl(options.baseUrl)))
        })
        return WarpClient.of({ api })
      })
    )
}
