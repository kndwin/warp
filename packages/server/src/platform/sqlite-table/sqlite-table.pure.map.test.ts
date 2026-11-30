import { assert, describe, it } from "@effect/vitest"
import { mapRowToSqlite, mapSqliteToRow } from "./sqlite-table.pure.map.ts"

describe("mapRowToSqlite", () => {
  it("stores booleans as 0 and 1", () => {
    // Arrange
    const row = { id: "1", closed: true, open: false, title: "Ship" }
    // Act
    const stored = mapRowToSqlite({ row })
    // Assert
    assert.deepStrictEqual(stored, { id: "1", closed: 1, open: 0, title: "Ship" })
  })
})

describe("mapSqliteToRow", () => {
  it("reads 0 and 1 back as booleans only in boolean columns", () => {
    // Arrange
    const row = { id: "1", closed: 1, count: 0 }
    // Act
    const decoded = mapSqliteToRow({ row, booleans: ["closed"] })
    // Assert
    assert.deepStrictEqual(decoded, { id: "1", closed: true, count: 0 })
  })
})
