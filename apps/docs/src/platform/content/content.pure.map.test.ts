import { assert, describe, it } from "@effect/vitest"
import { mapFilesToCode } from "./content.pure.map.ts"

describe("mapFilesToCode", () => {
  it("joins files of one language into one block, each under its name", () => {
    // Arrange
    const files = [
      { name: "a.ts", code: "const a = 1", language: "ts" as const },
      { name: "b.ts", code: "const b = 2", language: "ts" as const }
    ]
    // Act
    const blocks = mapFilesToCode({ files })
    // Assert
    assert.deepStrictEqual(blocks, [{ language: "ts", code: "// a.ts\nconst a = 1\n\n// b.ts\nconst b = 2" }])
  })

  it("starts a new block when the language changes, with that language's comment", () => {
    // Arrange
    const files = [
      { name: "schema.sql", code: "select 1", language: "sql" as const },
      { name: "source.ts", code: "make()", language: "ts" as const }
    ]
    // Act
    const blocks = mapFilesToCode({ files })
    // Assert
    assert.deepStrictEqual(blocks, [
      { language: "sql", code: "-- schema.sql\nselect 1" },
      { language: "ts", code: "// source.ts\nmake()" }
    ])
  })
})
