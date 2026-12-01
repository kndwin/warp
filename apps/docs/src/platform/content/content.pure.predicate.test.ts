import { assert, describe, it } from "@effect/vitest"
import { isForStack } from "./content.pure.predicate.ts"

describe("isForStack", () => {
  it("keeps what names no part of the stack", () => {
    // Arrange
    const stack = { client: "react" as const, query: "qb" as const, database: "postgres" as const }
    // Act
    const kept = isForStack({ item: {}, stack })
    // Assert
    assert.strictEqual(kept, true)
  })

  it("keeps what names the chosen client, query layer and database, and drops the rest", () => {
    // Arrange
    const stack = { client: "react" as const, query: "qb" as const, database: "postgres" as const }
    const items = [
      { client: "react" as const },
      { client: "effect-ui" as const },
      { query: "qb" as const },
      { query: "sql" as const },
      { database: "postgres" as const },
      { database: "sqlite" as const }
    ]
    // Act
    const kept = items.map((item) => isForStack({ item, stack }))
    // Assert
    assert.deepStrictEqual(kept, [true, false, true, false, true, false])
  })
})
