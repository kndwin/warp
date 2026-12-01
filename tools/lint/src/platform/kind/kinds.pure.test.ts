import { assert, describe, it } from "@effect/vitest"
import { getKebabProblem, getFileKind, getRuleSuffixes } from "./kinds.pure.ts"
import { Match } from "effect"
describe("kinds", () => {
  it("matches the most specific suffix first", () => {
    // Arrange
    const files = ["a.pure.map.test.ts", "a.pure.map.ts", "a.pure.test.ts", "a.pure.ts", "main.ts", "a.ts"]
    // Act
    const kinds = files.map((f) => {
      const k = getFileKind({ path: f })
      return Match.value(k).pipe(
        Match.when(undefined, () => undefined),
        Match.when({ name: Match.string }, (named) => named.name),
        Match.orElse((suffixed) => suffixed.suffix)
      )
    })
    // Assert
    assert.deepStrictEqual(kinds, [
      ".pure.map.test.ts",
      ".pure.map.ts",
      ".pure.test.ts",
      ".pure.ts",
      "main.ts",
      undefined
    ])
  })

  it("names the first path segment that isn't kebab-case", () => {
    // Arrange
    const paths = [
      "apps/todo/src/todo.make.ts",
      "apps/todo/src/Todo.make.ts",
      "packages/client/src/query-collection/query-collection.make.ts",
      "packages/client/src/queryCollection/x.pure.ts",
      "tools/lint/Any.ts"
    ]
    // Act
    const problems = paths.map((path) => getKebabProblem({ path }))
    // Assert
    assert.deepStrictEqual(problems, [undefined, "Todo", undefined, "queryCollection", undefined])
  })

  it("lists the file suffixes a rule covers", () => {
    // Arrange
    const ruleFile = "/repo/+rule/make-files/make-files.yml"
    // Act
    const suffixes = getRuleSuffixes({ ruleFile })
    // Assert
    assert.deepStrictEqual(suffixes, [".make.ts"])
  })
})
