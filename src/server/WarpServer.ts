/**
 * Implements `WarpGroup` inside the app's own HttpApi.
 */
import { Effect, Layer } from "effect"
import type { HttpApi } from "effect/http-api"
import { HttpApiBuilder } from "effect/http-api"
import type { WarpGroup } from "../schema/Protocol.ts"
import type * as Shape from "../schema/Shape.ts"
import type * as Table from "../schema/Table.ts"
import * as Mutations from "./Mutations.ts"
import * as Outbox from "./Outbox.ts"
import * as Shapes from "./Shapes.ts"

export interface Config {
  readonly tables: ReadonlyArray<Table.Any>
  readonly shapes: ReadonlyArray<Shape.Any>
  readonly streamsUrl: string
  readonly publicStreamsUrl?: string
}

/** Installs the outbox trigger for each synced table. Run as a migration. */
export const migrate = (config: Pick<Config, "tables">) => Outbox.install(config.tables)

/** `api` must include `WarpGroup`. */
export const layer = (api: HttpApi.HttpApi<string, any> | object, config: Config) =>
  HttpApiBuilder.group(
    api as unknown as HttpApi.HttpApi<string, typeof WarpGroup>,
    "warp",
    Effect.fn(function*(handlers) {
      const shapes = yield* Shapes.Shapes
      const mutations = yield* Mutations.Mutations
      return handlers.handleAll({
        resolveShape: ({ params, payload }) => shapes.resolve(params.name, payload),
        mutate: ({ payload }) => mutations.apply(payload.mutations)
      })
    })
  ).pipe(
    Layer.provide([
      Shapes.layer(config),
      Mutations.layer(config.tables)
    ])
  )
