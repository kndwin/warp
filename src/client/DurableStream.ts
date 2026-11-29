/**
 * The durable-streams read protocol as an Effect `Stream`.
 *
 * Each GET returns a batch of JSON messages and the next offset, so the
 * whole read loop (catch-up, then the long-poll live tail) is one
 * `Stream.paginate` whose state is the offset.
 */
import { Effect, Option, Stream } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"

export interface Batch {
  readonly messages: ReadonlyArray<unknown>
  /** Resume from here. Persist it with the rows it produced. */
  readonly offset: string
  /** True once this batch reaches the current end of the stream. */
  readonly upToDate: boolean
}

interface State {
  readonly offset: string
  readonly cursor: string | undefined
  readonly upToDate: boolean
}

export const read = (url: string, options?: {
  /** `-1` reads from the start. */
  readonly offset?: string
  /** Keep tailing with long-poll after catching up (default true). */
  readonly live?: boolean
}): Stream.Stream<Batch, unknown, HttpClient.HttpClient> => {
  const live = options?.live ?? true
  return Stream.paginate<State, Batch, unknown, HttpClient.HttpClient>(
    { offset: options?.offset ?? "-1", cursor: undefined, upToDate: false },
    (s) =>
      Effect.gen(function*() {
        const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
        let req = HttpClientRequest.get(url).pipe(HttpClientRequest.setUrlParam("offset", s.offset))
        // Catch-up reads are plain offset ranges, so a CDN can cache them;
        // only the live tail is a long-poll that reaches the origin.
        if (live && s.upToDate) req = HttpClientRequest.setUrlParam(req, "live", "long-poll")
        if (s.cursor) req = HttpClientRequest.setUrlParam(req, "cursor", s.cursor)
        const res = yield* http.execute(req)
        const messages = res.status === 204 ? [] : ((yield* res.json) as ReadonlyArray<unknown>)
        const offset = res.headers["stream-next-offset"] ?? s.offset
        const upToDate = res.headers["stream-up-to-date"] === "true"
        const next: State = { offset, cursor: res.headers["stream-cursor"], upToDate }
        const done = !live && upToDate
        return [[{ messages, offset, upToDate }], done ? Option.none() : Option.some(next)] as const
      })
  )
}
