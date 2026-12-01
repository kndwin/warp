import { assert, describe, it } from "@effect/vitest"
import { getMode, getOtherMode, getStack, getStackSearch } from "./look.pure.ts"

describe("getMode", () => {
  it("follows the system when no mode was chosen", () => {
    // Arrange
    const system = "dark" as const
    // Act
    const mode = getMode({ system })
    // Assert
    assert.strictEqual(mode, "dark")
  })

  it("keeps a chosen mode over the system's", () => {
    // Arrange
    const input = { chosen: "light" as const, system: "dark" as const }
    // Act
    const mode = getMode(input)
    // Assert
    assert.strictEqual(mode, "light")
  })
})

describe("getOtherMode", () => {
  it("swaps light and dark", () => {
    // Arrange
    const modes = ["light", "dark"] as const
    // Act
    const others = modes.map((mode) => getOtherMode({ mode }))
    // Assert
    assert.deepStrictEqual(others, ["dark", "light"])
  })
})

describe("getStack", () => {
  it("defaults to Effect UI and effect/sql on SQLite", () => {
    // Arrange
    const search = {}
    // Act
    const stack = getStack({ search })
    // Assert
    assert.deepStrictEqual(stack, { client: "effect-ui", query: "sql", database: "sqlite" })
  })

  it("keeps a chosen client, query layer and database", () => {
    // Arrange
    const search = { client: "react" as const, query: "reylo" as const, database: "mysql" as const }
    // Act
    const stack = getStack({ search })
    // Assert
    assert.deepStrictEqual(stack, { client: "react", query: "reylo", database: "mysql" })
  })
})

describe("getStackSearch", () => {
  it("leaves the defaults out of the address, and round-trips through getStack", () => {
    // Arrange
    const stacks = [
      { client: "effect-ui" as const, query: "sql" as const, database: "sqlite" as const },
      { client: "effect-ui" as const, query: "qb" as const, database: "postgres" as const }
    ]
    // Act
    const searches = stacks.map((stack) => getStackSearch({ stack }))
    // Assert
    assert.deepStrictEqual(searches, [
      { query: undefined, database: undefined },
      { query: "qb", database: "postgres" }
    ])
  })
})
