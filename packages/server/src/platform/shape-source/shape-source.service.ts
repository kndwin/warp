import { ShapeNotFound } from "@warp/schema/protocol-schema"
import { Context, Effect, Layer } from "effect"
import type { ShapeSource } from "./shape-source.make.ts"

export class ShapeSources extends Context.Service<
  ShapeSources,
  {
    readonly all: ReadonlyArray<ShapeSource>
    readonly get: (name: string) => Effect.Effect<ShapeSource, ShapeNotFound>
    readonly tables: ReadonlyArray<string>
  }
>()("@warp/server/ShapeSources") {
  static readonly layer = <R>(sources: ReadonlyArray<Effect.Effect<ShapeSource<any>, never, R>>) =>
    Layer.effect(
      ShapeSources,
      Effect.gen(function* () {
        const all: ReadonlyArray<ShapeSource> = yield* Effect.all(sources)
        const byName = new Map(all.map((source) => [source.shape.name, source]))
        const get = (name: string) =>
          Effect.fromNullishOr(byName.get(name)).pipe(Effect.mapError(() => new ShapeNotFound({ name })))
        return ShapeSources.of({ all, get, tables: [...new Set(all.map((source) => source.table))] })
      })
    )
}
