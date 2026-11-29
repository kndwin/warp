import { Context, flow, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { HttpApiClient } from "effect/http-api"
import { AppApi } from "../domain/domain.constant.ts"

export class AppClient extends Context.Service<AppClient, HttpApiClient.ForApi<typeof AppApi>>()(
  "@warp/todo/AppClient"
) {
  static readonly layer = (baseUrl: string) =>
    Layer.effect(
      AppClient,
      HttpApiClient.make(AppApi, {
        transformClient: HttpClient.mapRequest(flow(HttpClientRequest.prependUrl(baseUrl)))
      })
    )
}
