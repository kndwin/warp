import { assert, describe, it } from "@effect/vitest"
import { mapBlockToMarkdown, mapFilesToCode, mapPageToMarkdown } from "./content.pure.map.ts"

const stack = { client: "effect-ui" as const, query: "sql" as const, database: "sqlite" as const }

describe("mapFilesToCode", () => {
  it("joins files of one language into one block, each under its name", () => {
    // Arrange
    const files = [
      { name: "a.ts", code: "const a = 1", language: "ts" as const },
      { name: "b.ts", code: "const b = 2", language: "ts" as const }
    ]
    // Act
    const blocks = mapFilesToCode({ files, stack })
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
    const blocks = mapFilesToCode({ files, stack })
    // Assert
    assert.deepStrictEqual(blocks, [
      { language: "sql", code: "-- schema.sql\nselect 1" },
      { language: "ts", code: "// source.ts\nmake()" }
    ])
  })

  it("leaves out files for another client, query layer or database", () => {
    // Arrange
    const files = [
      { name: "source.ts", code: "sql()", language: "ts" as const, query: "sql" as const },
      { name: "source.ts", code: "qb()", language: "ts" as const, query: "qb" as const },
      { name: "db.ts", code: "pg()", language: "ts" as const, database: "postgres" as const },
      { name: "view.ts", code: "react()", language: "ts" as const, client: "react" as const }
    ]
    // Act
    const blocks = mapFilesToCode({ files, stack })
    // Assert
    assert.deepStrictEqual(blocks, [{ language: "ts", code: "// source.ts\nsql()" }])
  })
})

describe("mapBlockToMarkdown", () => {
  it("names the stack a file is for in its title", () => {
    // Arrange
    const block = {
      _tag: "Files" as const,
      files: [{ name: "source.ts", code: "qb()", language: "ts" as const, query: "qb" as const }]
    }
    // Act
    const markdown = mapBlockToMarkdown({ block })
    // Assert
    assert.strictEqual(markdown, '```ts title="source.ts, effect-qb"\nqb()\n```')
  })

  it("fences code with its language and title, and longer than any fence inside it", () => {
    // Arrange
    const block = { _tag: "Code" as const, title: "run.sh", code: "echo ```", language: "shell" as const }
    // Act
    const markdown = mapBlockToMarkdown({ block })
    // Assert
    assert.strictEqual(markdown, '````bash title="run.sh"\necho ```\n````')
  })

  it("writes a table, escaping pipes in its cells", () => {
    // Arrange
    const block = { _tag: "Table" as const, columns: ["name", "type"], rows: [["key", "a | b"]] }
    // Act
    const markdown = mapBlockToMarkdown({ block })
    // Assert
    assert.strictEqual(markdown, "| name | type |\n| :-- | :-- |\n| key | a \\| b |")
  })
})

describe("mapPageToMarkdown", () => {
  it("writes the title, the summary and each section under its heading", () => {
    // Arrange
    const page = {
      title: "Shapes",
      summary: "A contract.",
      sections: [{ heading: "Params", blocks: [{ _tag: "Text" as const, text: "Keys." }] }]
    }
    // Act
    const markdown = mapPageToMarkdown({ page })
    // Assert
    assert.strictEqual(markdown, "# Shapes\n\nA contract.\n\n## Params\n\nKeys.\n")
  })
})
