import { assert, describe, it } from "@effect/vitest"
import { isGoverned, isInScope } from "./kinds.pure.predicate.ts"
describe("kinds predicates", () => {
  it("governs src and test folders of packages and apps", () => {
    // Arrange
    const paths = [
      "packages/a/src/x.ts",
      "packages/b/test/x.ts",
      "apps/todo/test/x.ts",
      "apps/example-todo/client/src/x.ts",
      "apps/example-todo/client/src/platform/ui/button.ts",
      "tools/lint/x.ts"
    ]
    // Act
    const governed = paths.map((path) => isGoverned({ path }))
    // Assert
    assert.deepStrictEqual(governed, [true, true, true, true, false, false])
  })

  it("covers files of the rule's kind under its folder only", () => {
    // Arrange
    const ruleFile = "/repo/packages/client/+rule/make-files/make-files.yml"
    // Act
    const results = [
      "/repo/packages/client/src/feature/collection-query/collection-query.make.ts",
      "/repo/packages/client/src/feature/collection-query/collection-query.schema.ts",
      "/repo/packages/server/src/feature/shapes/shapes.make.ts"
    ].map((f) => isInScope({ ruleFile: ruleFile, file: f }))
    // Assert
    assert.deepStrictEqual(results, [true, false, false])
  })
})
