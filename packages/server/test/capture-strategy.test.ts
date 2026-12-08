import { assert, describe, it } from "@effect/vitest"
import { Clock, Effect, Ref, Schedule } from "effect"
import { TestClock } from "effect/testing"
import * as Capture from "../src/platform/capture-strategy/capture-strategy.make.ts"
import type { CaptureStrategy } from "../src/platform/capture-strategy/capture-strategy.constant.ts"

const poll = (schedule: Schedule.Schedule<unknown>): CaptureStrategy => ({ _tag: "Poll", schedule })

const recording = (found: (call: number) => boolean) =>
  Effect.gen(function* () {
    const times = yield* Ref.make<ReadonlyArray<number>>([])
    const step = Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis
      const calls = yield* Ref.updateAndGet(times, (all) => [...all, now])
      return found(calls.length)
    })
    return { times, step }
  })

describe("Capture.make with Poll", () => {
  it.effect("polls on the schedule while nothing changes", () =>
    Effect.gen(function* () {
      // Arrange
      const capture = yield* Capture.make(poll(Schedule.spaced("20 millis")))
      const { times, step } = yield* recording(() => false)
      yield* Effect.forkScoped(capture.follow(step))
      // Act
      yield* TestClock.adjust("60 millis")
      // Assert
      assert.deepStrictEqual(yield* Ref.get(times), [0, 20, 40, 60])
    })
  )

  it.effect("starts the schedule over after a poll that found changes", () =>
    Effect.gen(function* () {
      // Arrange
      const capture = yield* Capture.make(poll(Schedule.exponential("10 millis")))
      const { times, step } = yield* recording((call) => call === 3)
      yield* Effect.forkScoped(capture.follow(step))
      // Act
      yield* TestClock.adjust("60 millis")
      // Assert
      assert.deepStrictEqual(yield* Ref.get(times), [0, 10, 30, 30, 40, 60])
    })
  )

  it.effect("polls at once when woken by a write", () =>
    Effect.gen(function* () {
      // Arrange
      const capture = yield* Capture.make(poll(Schedule.spaced("1 hour")))
      const { times, step } = yield* recording(() => false)
      yield* Effect.forkScoped(capture.follow(step))
      yield* TestClock.adjust("1 second")
      // Act
      yield* capture.wake
      yield* TestClock.adjust("1 millis")
      // Assert
      assert.deepStrictEqual(yield* Ref.get(times), [0, 1000])
    })
  )
})
