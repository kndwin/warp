import type { WarpGroup } from "@warp/schema/Protocol"
import type * as Shape from "@warp/schema/Shape"
import type * as Table from "@warp/schema/Table"
import { Effect, Layer } from "effect"
import type { HttpApi } from "effect/http-api"
import { HttpApiBuilder } from "effect/http-api"
import { Mutations } from "../../feature/mutations/mutations.service.ts"
import { Shapes } from "../../feature/shapes/shapes.service.ts"
import { Outbox } from "../outbox/outbox.service.ts"

export const makeMigration = (tables: ReadonlyArray<Table.Any>) =>
  Effect.gen(function* () {
    const outbox = yield* Outbox
    yield* outbox.install(tables)
  }).pipe(Effect.provide(Outbox.layer))

export const make = (
  api: object,
  config: {
    readonly tables: ReadonlyArray<Table.Any>
    readonly shapes: ReadonlyArray<Shape.Any>
    readonly streamsUrl: string
    readonly publicStreamsUrl?: string | undefined
  }
) =>
  HttpApiBuilder.group(
    api as HttpApi.HttpApi<string, typeof WarpGroup>,
    "warp",
    Effect.fn(function* (handlers) {
      const shapes = yield* Shapes
      const mutations = yield* Mutations
      return handlers.handleAll({
        resolveShape: ({ params, payload }) => shapes.resolve(params.name, payload),
        mutate: ({ payload }) => mutations.apply(payload.mutations)
      })
    })
  ).pipe(Layer.provide([Shapes.layer(config), Mutations.layer(config.tables)]), Layer.provide(Outbox.layer))
