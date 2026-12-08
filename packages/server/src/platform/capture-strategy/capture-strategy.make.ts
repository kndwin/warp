import { Effect, Queue } from "effect"
import type { CaptureStrategy } from "./capture-strategy.constant.ts"

export const make = (capture: CaptureStrategy) =>
  Effect.gen(function* () {
    const wakes = yield* Queue.sliding<void>(1)

    const wake = Queue.offer(wakes, undefined).pipe(Effect.asVoid)

    const follow = <R>(step: Effect.Effect<boolean, never, R>) =>
      Effect.raceFirst(
        Effect.uninterruptible(step).pipe(Effect.repeat({ schedule: capture.schedule, until: (found) => found })),
        Queue.take(wakes)
      ).pipe(Effect.forever)

    return { wake, follow }
  })
