import { assert, describe, it } from "@effect/vitest"
import { isSupported } from "./look.pure.predicate.ts"

describe("isSupported", () => {
  it("runs effect/sql on every database, effect-qb on Postgres and reylo on Postgres or MySQL", () => {
    // Arrange
    const pairs = [
      { query: "sql", database: "sqlite" },
      { query: "qb", database: "postgres" },
      { query: "qb", database: "mysql" },
      { query: "reylo", database: "mysql" },
      { query: "reylo", database: "sqlite" }
    ] as const
    // Act
    const supported = pairs.map((pair) => isSupported(pair))
    // Assert
    assert.deepStrictEqual(supported, [true, true, false, true, false])
  })
})
