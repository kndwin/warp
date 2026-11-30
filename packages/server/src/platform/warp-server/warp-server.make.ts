import type { WarpGroup } from "@warp/schema/protocol"
import { Effect, Layer } from "effect"
import type { HttpApi } from "effect/http-api"
import { HttpApiBuilder } from "effect/http-api"
import { Mutations } from "../../feature/mutations/mutations.service.ts"
import { Shapes } from "../../feature/shapes/shapes.service.ts"
import { Outbox } from "../outbox/outbox.service.ts"
import { ShapeSources } from "../shape-source/shape-source.service.ts"

export const makeMigration = () =>
  Effect.gen(function* () {
    const outbox = yield* Outbox
    const sources = yield* ShapeSources
    yield* outbox.install(sources.tables)
  }).pipe(Effect.provide(Outbox.layer))

export const make = (
  api: object,
  config: { readonly streamsUrl: string; readonly publicStreamsUrl?: string | undefined }
) =>
  HttpApiBuilder.group(
    api as HttpApi.HttpApi<string, typeof WarpGroup>,
    "warp",
    Effect.fn(function* (handlers) {
      const shapes = yield* Shapes
      const mutations = yield* Mutations
      return handlers.handleAll({
        resolveShape: ({ params, payload }) => shapes.resolve(params.name, payload),
        readShape: ({ params, payload }) => shapes.read(params.name, payload),
        mutate: ({ payload }) => mutations.apply(payload.mutations)
      })
    })
  ).pipe(Layer.provide([Shapes.layer(config), Mutations.layer]), Layer.provide(Outbox.layer))
