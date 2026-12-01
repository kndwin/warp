import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { PureFileKind } from "./pure.rule-file-kind.ts"
import { PureMapFileKind } from "./pure-map.rule-file-kind.ts"
import { PurePredicateFileKind } from "./pure-predicate.rule-file-kind.ts"
import { NoAmbientLint } from "./no-ambient.rule-lint.ts"
import { NoModuleStateLint } from "./no-module-state.rule-lint.ts"
import { OnlyFunctionsLint } from "./only-functions.rule-lint.ts"
import { ObjectInputLint } from "./object-input.rule-lint.ts"
import { SchemaInputLint } from "./schema-input.rule-lint.ts"
import { ColocatedTestLint } from "./colocated-test.rule-lint.ts"

export const PureFilesRule = Rule.make({
  id: "pure-files",
  description: RuleDescription.make({
    title: "Pure files",
    category: "File kinds",
    summary:
      "A `*.pure.ts`, `*.pure.map.ts` or `*.pure.predicate.ts` holds pure functions: importing it does nothing, and its functions give the same output for the same input.",
    table: {
      head: ["file", "holds", "named"],
      rows: [
        ["`*.pure.ts`", "getters and composers", "`get…`, `compose…`"],
        ["`*.pure.map.ts`", "mappers", "`mapXToY`"],
        ["`*.pure.predicate.ts`", "predicates", "`is…`, `has…`, `should…`"]
      ]
    },
    points: [
      "The other data kinds follow the same no-effects rule: every kind declared with `pure: true` (`*.make.ts`, `*.dsl.ts`, `*.schema.ts`, `*.constant.ts`, `*.collection.ts`, `*.collection-query.ts`, `*.table.ts`, `*.shape.ts`, `*.shape-source.ts`, `*.http-api.ts`, `*.migration.ts`, `*.update.ts`, `*.view.ts`, `*.route.ts`). A `*.make.ts` may return an Effect, a Stream or a Layer; it never runs one.",
      "A pure file exports functions and types only. Plain values go in a `*.constant.ts` (`constant-files`), and Schemas in a `*.schema.ts` (`schema-files`).",
      "Every pure file has a colocated test named after it: `x.pure.ts` → `x.pure.test.ts`, `x.pure.map.ts` → `x.pure.map.test.ts` (`test-files`).",
      "Allowed: exported `const` functions and types; private constants and helpers; imports of other data modules and `effect`.",
      "Not allowed: ambient effects (`window`, `document`, `navigator`, `localStorage`, `sessionStorage`, `fetch`, `console`, `process`, `globalThis`); non-determinism (`Math.random()`, `Date.now()`, `new Date()`); module state (top-level `let` or `var`); statements that run on import.",
      "Effects run in a `*.service.ts` (`service-files`), in the Effects a `*.make.ts` returns, or in `apps/*/src/main.ts`.",
      "Naming is checked by `function-names`."
    ],
    sections: [
      {
        heading: "Inputs: one object, typed by a Schema",
        paragraphs: [
          "Every exported function takes one object parameter, and its type is a Schema type declared in a `*.schema.ts` (or a package's `…-schema` export): `export const getColumns = ({ expr }: typeof GetColumnsInputSchema.Type) => …`.",
          "The Schema is the input's type; nothing is decoded per call. Code at a boundary can decode with it.",
          "A generic function (`<A>({ values }: { readonly values: ReadonlyArray<A> })`) can't have a Schema input, so it only needs the single object parameter. Private helpers and callbacks inside the file are exempt."
        ]
      }
    ],
    examples: [
      RuleExample.make({
        file: "packages/x/src/feature/double/double.pure.ts",
        code: `
          import type { GetDoubleInputSchema } from "./double.schema.ts"

          const factor = 2
          export const getDouble = ({ value }: typeof GetDoubleInputSchema.Type) => value * factor
          export const getFirst = <A>({ values }: { readonly values: ReadonlyArray<A> }) => values[0]
        `
      }),
      RuleExample.make({
        title: "positional parameters",
        file: "packages/x/src/feature/sum/sum.pure.ts",
        code: `
          import type { GetSumInputSchema } from "./sum.schema.ts"

          export const getSum = (a: number, b: number) => a + b
          export const getTotal = ({ values }: typeof GetSumInputSchema.Type) => values.length
        `,
        flags: ObjectInputLint
      }),
      RuleExample.make({
        title: "an inline input type",
        file: "packages/x/src/feature/double/double.pure.ts",
        code: `export const getDouble = ({ value }: { readonly value: number }) => value * 2`,
        flags: SchemaInputLint
      }),
      RuleExample.make({
        title: "exports a value",
        file: "packages/x/src/feature/size/size.pure.ts",
        code: `
          export const sizes = ["sm", "md"] as const
          export const getFirst = () => sizes[0]
        `,
        flags: OnlyFunctionsLint
      }),
      RuleExample.make({
        title: "tested",
        files: ["packages/x/src/feature/half/half.pure.ts", "packages/x/src/feature/half/half.pure.test.ts"]
      }),
      RuleExample.make({
        title: "no test next to it",
        files: ["packages/x/src/feature/half/half.pure.ts"],
        flags: ColocatedTestLint
      }),
      RuleExample.make({
        title: "ambient effect",
        file: "packages/x/src/feature/log/log.pure.ts",
        code: `
          import type { GetLogInputSchema } from "./log.schema.ts"

          export const getLog = ({ text }: typeof GetLogInputSchema.Type) => console.log(text)
        `,
        flags: NoAmbientLint
      }),
      RuleExample.make({
        title: "non-determinism",
        file: "packages/x/src/feature/stamp/stamp.pure.ts",
        code: `export const getStamp = () => Date.now()`,
        flags: NoAmbientLint
      }),
      RuleExample.make({
        title: "ambient effect in a make file",
        file: "packages/x/src/feature/clock/clock.make.ts",
        code: `export const make = () => new Date()`,
        flags: NoAmbientLint
      }),
      RuleExample.make({
        title: "module state",
        file: "packages/x/src/feature/count/count.pure.ts",
        code: `
          let count = 0
          export const getNext = () => count + 1
        `,
        flags: NoModuleStateLint
      }),
      RuleExample.make({
        title: "a statement that runs on import",
        file: "packages/x/src/feature/size/size.constant.ts",
        code: `
          export const sizes: Array<string> = []
          sizes.push("sm")
        `,
        flags: NoModuleStateLint
      })
    ]
  }),
  fileKinds: [PureFileKind, PureMapFileKind, PurePredicateFileKind],
  linting: [NoAmbientLint, NoModuleStateLint, OnlyFunctionsLint, ObjectInputLint, SchemaInputLint, ColocatedTestLint]
})
