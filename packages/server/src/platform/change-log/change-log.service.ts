import { Context, Effect, Layer } from "effect"
import type { ChangeSchema } from "../change-feed/change-feed.schema.ts"
import * as ChangeLogMemory from "./change-log-memory.make.ts"
import type { CapturedChangeSchema, ChangeLogError } from "./change-log.schema.ts"

export class ChangeLog extends Context.Service<
  ChangeLog,
  {
    readonly append: (changes: ReadonlyArray<typeof CapturedChangeSchema.Type>) => Effect.Effect<void, ChangeLogError>
    readonly head: Effect.Effect<number, ChangeLogError>
    readonly readAfter: (
      position: number,
      limit: number
    ) => Effect.Effect<ReadonlyArray<typeof ChangeSchema.Type>, ChangeLogError>
    readonly trim: (position: number) => Effect.Effect<void, ChangeLogError>
  }
>()("@warp/server/change-log") {
  static readonly layerMemory = Layer.effect(ChangeLog, Effect.map(ChangeLogMemory.make(), ChangeLog.of))
}
