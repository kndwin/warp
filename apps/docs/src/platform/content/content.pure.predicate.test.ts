import { assert, describe, it } from "@effect/vitest"
import { isForStack } from "./content.pure.predicate.ts"

describe("isForStack", () => {
  it("keeps what names no client or server", () => {
    // Arrange
    const stack = { client: "react" as const, server: "qb" as const }
    // Act
    const kept = isForStack({ item: {}, stack })
    // Assert
    assert.strictEqual(kept, true)
  })

  it("keeps what names the chosen client and server, and drops the rest", () => {
    // Arrange
    const stack = { client: "react" as const, server: "qb" as const }
    const items = [
      { client: "react" as const },
      { client: "effect-ui" as const },
      { server: "qb" as const },
      { server: "sql" as const }
    ]
    // Act
    const kept = items.map((item) => isForStack({ item, stack }))
    // Assert
    assert.deepStrictEqual(kept, [true, false, true, false])
  })
})
