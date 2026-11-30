import { assert, describe, it } from "@effect/vitest"
import { mapRowToStored, mapStoredToRow } from "./table-info.pure.map.ts"

describe("mapRowToStored", () => {
  it("stores booleans as 0 and 1", () => {
    // Arrange
    const row = { id: "1", closed: true, open: false, title: "Ship" }
    // Act
    const stored = mapRowToStored({ row })
    // Assert
    assert.deepStrictEqual(stored, { id: "1", closed: 1, open: 0, title: "Ship" })
  })
})

describe("mapStoredToRow", () => {
  it("reads 0 and 1 back as booleans only in boolean columns", () => {
    // Arrange
    const row = { id: "1", closed: 1, count: 0 }
    // Act
    const decoded = mapStoredToRow({ row, booleans: ["closed"] })
    // Assert
    assert.deepStrictEqual(decoded, { id: "1", closed: true, count: 0 })
  })
})
