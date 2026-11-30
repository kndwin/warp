import { Context, flow, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { HttpApiClient } from "effect/http-api"
import { AppApi } from "@warp/example-issues-shared/domain-http-api"

export class AppClient extends Context.Service<AppClient, HttpApiClient.ForApi<typeof AppApi>>()(
  "@warp/example-issues-client-effect-ui/AppClient"
) {
  static readonly layer = (baseUrl: string) =>
    Layer.effect(
      AppClient,
      HttpApiClient.make(AppApi, {
        transformClient: HttpClient.mapRequest(flow(HttpClientRequest.prependUrl(baseUrl)))
      })
    )
}
