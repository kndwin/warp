import { Effect, Queue, type Schedule } from "effect"

export const make = (schedule: Schedule.Schedule<unknown>) =>
  Effect.gen(function* () {
    const wakes = yield* Queue.sliding<void>(1)

    const wake = Queue.offer(wakes, undefined).pipe(Effect.asVoid)

    const follow = <R>(step: Effect.Effect<boolean, never, R>) =>
      Effect.raceFirst(
        Effect.uninterruptible(step).pipe(Effect.repeat({ schedule, until: (found) => found })),
        Queue.take(wakes)
      ).pipe(Effect.forever)

    return { wake, follow }
  })
