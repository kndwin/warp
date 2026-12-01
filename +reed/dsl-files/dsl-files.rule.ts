import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { DslFileKind } from "./dsl.rule-file-kind.ts"
import { BuildersLint } from "./builders.rule-lint.ts"

export const DslFilesRule = Rule.make({
  id: "dsl-files",
  description: RuleDescription.make({
    title: "DSL files",
    category: "File kinds",
    summary:
      "A `*.dsl.ts` holds the builders of a small language: functions whose call sites read like the thing they build. `CollectionExpression.and(CollectionExpression.eq(t.orgId, p.orgId), CollectionExpression.isNull(t.deletedAt))` reads like the SQL it compiles to, which `CollectionExpression.makeAnd({ args: [...] })` would not.",
    points: [
      "Exports are functions and types only. Builders take positional arguments and may be variadic.",
      "Names are short and follow the language, not `function-names`: `eq`, `and`, `isIn`, `startsWith`. Avoid reserved words (`isIn`, not `in`).",
      "It is a data module, so `pure-files` applies: builders return plain data and never run effects.",
      "Builders only assemble a tree; anything that interprets it (compiling, normalising) goes in a `*.pure.ts` or `*.pure.map.ts` with its test."
    ],
    examples: [
      RuleExample.make({
        file: "packages/x/src/feature/expr/expr.dsl.ts",
        code: `
          export interface Col {
            readonly table: string
            readonly name: string
          }
          export const col = (table: string, name: string): Col => ({ table, name })
          export const and = (...args: ReadonlyArray<Col>) => ({ _tag: "And", args })
        `
      }),
      RuleExample.make({
        title: "a plain value",
        file: "packages/x/src/feature/expr/expr.dsl.ts",
        code: `
          export const ops = ["eq", "neq"] as const
          export const eq = (left: string, right: string) => ({ left, right })
        `,
        flags: BuildersLint
      })
    ]
  }),
  fileKinds: [DslFileKind],
  appliesTo: [DslFileKind],
  linting: [BuildersLint]
})
