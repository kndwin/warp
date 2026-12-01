import { assert, describe, it } from "@effect/vitest"
import { getMove } from "./shapes.pure.ts"

describe("getMove", () => {
  it("follows the move-in / move-out table", () => {
    // Arrange
    const cases = [
      { before: false, after: true },
      { before: true, after: true },
      { before: true, after: false },
      { before: false, after: false }
    ]
    // Act
    const moves = cases.map(getMove)
    // Assert
    assert.deepStrictEqual(moves, ["insert", "update", "delete", "skip"])
  })
})
