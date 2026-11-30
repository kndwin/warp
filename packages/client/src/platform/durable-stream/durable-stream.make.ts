import { Effect, Match, Option, Stream } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import type { BatchSchema, ReadStateSchema } from "./durable-stream.schema.ts"

const withParam = (
  request: HttpClientRequest.HttpClientRequest,
  key: string,
  value: string | undefined,
  when: boolean
) =>
  Match.value(when && value !== undefined).pipe(
    Match.when(true, () => HttpClientRequest.setUrlParam(request, key, value ?? "")),
    Match.orElse(() => request)
  )

export const make = (
  url: string,
  options?: { readonly offset?: string; readonly live?: boolean }
): Stream.Stream<typeof BatchSchema.Type, unknown, HttpClient.HttpClient> => {
  const live = options?.live ?? true
  return Stream.paginate<typeof ReadStateSchema.Type, typeof BatchSchema.Type, unknown, HttpClient.HttpClient>(
    { offset: options?.offset ?? "-1", cursor: undefined, upToDate: false },
    (state) =>
      Effect.gen(function* () {
        const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
        const base = HttpClientRequest.setUrlParam(HttpClientRequest.get(url), "offset", state.offset)
        const polled = withParam(base, "live", "long-poll", live && state.upToDate)
        const request = withParam(polled, "cursor", state.cursor, true)
        const response = yield* http.execute(request)
        const messages = yield* Match.value(response.status).pipe(
          Match.when(204, () => Effect.succeed([] as ReadonlyArray<unknown>)),
          Match.orElse(() => response.json as Effect.Effect<ReadonlyArray<unknown>, unknown>)
        )
        const offset = response.headers["stream-next-offset"] ?? state.offset
        const upToDate = response.headers["stream-up-to-date"] === "true"
        const next: typeof ReadStateSchema.Type = { offset, cursor: response.headers["stream-cursor"], upToDate }
        const following = Match.value(!live && upToDate).pipe(
          Match.when(true, () => Option.none<typeof ReadStateSchema.Type>()),
          Match.orElse(() => Option.some(next))
        )
        return [[{ messages, offset, upToDate }], following] as const
      })
  )
}
