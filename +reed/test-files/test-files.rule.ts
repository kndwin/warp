import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { TestFileKind } from "./test.rule-file-kind.ts"
import { ArrangeActAssertLint } from "./arrange-act-assert.rule-lint.ts"
import { ImportsLint } from "./imports.rule-lint.ts"
import { NoConstantTestsLint } from "./no-constant-tests.rule-lint.ts"

export const TestFilesRule = Rule.make({
  id: "test-files",
  description: RuleDescription.make({
    title: "Test files",
    category: "File kinds",
    summary: "Every test is written in three marked steps, in this order: `// Arrange`, `// Act`, `// Assert`.",
    points: [
      "Tests import `describe`, `it`, `assert` and `layer` from `@effect/vitest`, never `vitest`. Tests that need real time (servers, long-polls) pass `excludeTestServices: true` to `layer(...)`. Use `it.effect` for anything that runs an Effect, `layer(...)` to share services across tests, and `assert` over `expect`.",
      "These three comments are the only comments allowed outside `@ts-expect-error` (`no-comments`), and only in `*.test.ts` files.",
      "Every `*.pure.ts` has a `*.pure.test.ts` next to it (`pure-files`). Other tests live in the package's `test/` folder (`allowed-file-kinds`), which Reed doesn't check.",
      "One behaviour per test. If the Act step does two things, split the test.",
      "Constants and Schemas are never tested: they hold no logic. A test imports values from `*.pure.ts`, `*.make.ts`, `*.dsl.ts` and services, never from a `*.constant.ts` or `*.schema.ts` (`import type` is fine). Write the data a test needs inline, and test the functions that use constants and Schemas instead."
    ],
    examples: [
      RuleExample.make({
        file: "packages/x/src/feature/add/add.pure.test.ts",
        code: `
          import { assert, it } from "@effect/vitest"

          it("adds", () => {
            // Arrange
            const a = 1
            // Act
            const sum = a + 1
            // Assert
            assert.strictEqual(sum, 2)
          })
        `
      }),
      RuleExample.make({
        title: "an Effect",
        file: "packages/x/src/feature/add/add.pure.test.ts",
        code: `
          import { assert, it } from "@effect/vitest"
          import { Effect } from "effect"

          it.effect("succeeds", () =>
            Effect.gen(function* () {
              // Arrange
              const program = Effect.succeed(2)
              // Act
              const n = yield* program
              // Assert
              assert.strictEqual(n, 2)
            })
          )
        `
      }),
      RuleExample.make({
        title: "imports vitest",
        file: "packages/x/src/feature/add/add.pure.test.ts",
        code: `
          import { assert, it } from "vitest"

          it("adds", () => {
            // Arrange
            const a = 1
            // Act
            const sum = a + 1
            // Assert
            assert.strictEqual(sum, 2)
          })
        `,
        flags: ImportsLint
      }),
      RuleExample.make({
        title: "no steps",
        file: "packages/x/src/feature/add/add.pure.test.ts",
        code: `
          import { assert, it } from "@effect/vitest"

          it("adds", () => {
            assert.strictEqual(1 + 1, 2)
          })
        `,
        flags: ArrangeActAssertLint
      }),
      RuleExample.make({
        title: "steps out of order",
        file: "packages/x/src/feature/add/add.pure.test.ts",
        code: `
          import { assert, it } from "@effect/vitest"

          it("adds", () => {
            // Act
            const sum = 1 + 1
            // Arrange
            // Assert
            assert.strictEqual(sum, 2)
          })
        `,
        flags: ArrangeActAssertLint
      }),
      RuleExample.make({
        title: "tests a constant",
        file: "packages/x/src/feature/breakpoints/breakpoints.pure.test.ts",
        code: `
          import { assert, it } from "@effect/vitest"
          import { breakpoints } from "./rule.constant.ts"

          it("defines narrow", () => {
            // Arrange
            const name = "narrow"
            // Act
            const query = breakpoints[name]
            // Assert
            assert.isString(query)
          })
        `,
        flags: NoConstantTestsLint
      })
    ]
  }),
  fileKinds: [TestFileKind],
  appliesTo: [TestFileKind],
  linting: [ArrangeActAssertLint, ImportsLint, NoConstantTestsLint]
})
