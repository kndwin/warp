import { assert, describe, it } from "@effect/vitest"
import { getMode, getOtherMode, getStack } from "./look.pure.ts"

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
  it("defaults to Effect UI on effect/sql", () => {
    // Arrange
    const search = {}
    // Act
    const stack = getStack({ search })
    // Assert
    assert.deepStrictEqual(stack, { client: "effect-ui", server: "sql" })
  })

  it("keeps a chosen client and server", () => {
    // Arrange
    const search = { client: "react" as const, server: "reylo" as const }
    // Act
    const stack = getStack({ search })
    // Assert
    assert.deepStrictEqual(stack, { client: "react", server: "reylo" })
  })
})
