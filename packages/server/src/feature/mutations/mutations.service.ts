import { type MutationResultSchema, MutationRejected, type MutationSchema } from "@warp/schema/protocol-schema"
import type * as Shape from "@warp/schema/shape"
import { Context, Effect, Layer, Schema } from "effect"
import { ChangeFeed } from "../../platform/change-feed/change-feed.service.ts"
import { ShapeSources } from "../../platform/shape-source/shape-source.service.ts"
import { mapErrorToRejection } from "./mutations.pure.map.ts"

export class Mutations extends Context.Service<
  Mutations,
  {
    readonly apply: (
      mutations: ReadonlyArray<typeof MutationSchema.Type>
    ) => Effect.Effect<typeof MutationResultSchema.Type, MutationRejected>
  }
>()("@warp/server/mutations") {
  static readonly layer = Layer.effect(
    Mutations,
    Effect.gen(function* () {
      const feed = yield* ChangeFeed
      const sources = yield* ShapeSources

      const one = Effect.fnUntraced(function* (m: typeof MutationSchema.Type) {
        const source = yield* sources.get(m.shape)
        const writes = source.writes
        if (writes === undefined) {
          return yield* new MutationRejected({ reason: `shape ${m.shape} takes no writes` })
        }
        const fields = source.shape.row.fields as Schema.Struct.Fields
        const patchSchema = Schema.Struct(
          Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, Schema.optionalKey(field)]))
        )
        const decodeRow = Schema.decodeUnknownEffect(source.shape.row) as (
          u: unknown
        ) => Effect.Effect<Shape.Row<Shape.Any>, Schema.SchemaError>
        const decodePatch = Schema.decodeUnknownEffect(patchSchema) as (
          u: unknown
        ) => Effect.Effect<object, Schema.SchemaError>
        switch (m._tag) {
          case "insert":
            return yield* writes.insert(yield* decodeRow(m.value))
          case "update":
            return yield* writes.update(m.key, yield* decodePatch(m.patch))
          case "delete":
            return yield* writes.delete(m.key)
        }
      })

      const apply = (mutations: ReadonlyArray<typeof MutationSchema.Type>) =>
        feed.write(Effect.forEach(mutations, one, { discard: true })).pipe(
          Effect.map(({ txid }) => ({ txid })),
          Effect.mapError((error) => mapErrorToRejection({ error }))
        )

      return Mutations.of({ apply })
    })
  )
}
