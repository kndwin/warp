import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { ChangeLog } from "../src/platform/change-log/change-log.service.ts"

const change = (key: string) => ({ txid: "1", tbl: "todos", op: "insert" as const, old: null, new: { id: key } })

describe("ChangeLog.layerMemory", () => {
  it.effect("numbers appended changes from the head", () =>
    Effect.gen(function* () {
      // Arrange
      const log = yield* ChangeLog
      // Act
      yield* log.append([change("a"), change("b")])
      yield* log.append([change("c")])
      // Assert
      assert.strictEqual(yield* log.head, 3)
      assert.deepStrictEqual(
        (yield* log.readAfter(1, 10)).map((c) => c.id),
        [2, 3]
      )
    }).pipe(Effect.provide(ChangeLog.layerMemory))
  )

  it.effect("reads past the limit to the end of a transaction", () =>
    Effect.gen(function* () {
      // Arrange
      const log = yield* ChangeLog
      yield* log.append([change("a"), change("b"), change("c")])
      yield* log.append([change("d")])
      // Act
      const page = yield* log.readAfter(0, 2)
      // Assert
      assert.deepStrictEqual(
        page.map((c) => c.id),
        [1, 2, 3]
      )
    }).pipe(Effect.provide(ChangeLog.layerMemory))
  )

  it.effect("drops trimmed changes but keeps the head", () =>
    Effect.gen(function* () {
      // Arrange
      const log = yield* ChangeLog
      yield* log.append([change("a")])
      yield* log.append([change("b")])
      // Act
      yield* log.trim(1)
      // Assert
      assert.deepStrictEqual(
        (yield* log.readAfter(0, 10)).map((c) => c.id),
        [2]
      )
      assert.strictEqual(yield* log.head, 2)
    }).pipe(Effect.provide(ChangeLog.layerMemory))
  )
})
