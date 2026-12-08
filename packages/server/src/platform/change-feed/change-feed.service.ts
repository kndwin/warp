import { Context, Effect, Layer, Schedule } from "effect"
import * as CaptureStrategy from "../capture-strategy/capture-strategy.dsl.ts"

export class ChangeFeed extends Context.Service<ChangeFeed, CaptureStrategy.Feed>()("@warp/server/change-feed") {
  static readonly layer = <R = never>(options?: { readonly capture?: CaptureStrategy.CaptureStrategy<R> }) =>
    Layer.effect(
      ChangeFeed,
      Effect.map(
        (options?.capture ?? CaptureStrategy.Poll({ schedule: Schedule.spaced("20 millis") })).feed,
        ChangeFeed.of
      )
    )
}
