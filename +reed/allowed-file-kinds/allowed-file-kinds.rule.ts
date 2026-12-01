import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { DFileKind } from "./d.rule-file-kind.ts"
import { TestDFileKind } from "./test-d.rule-file-kind.ts"
import { FixtureFileKind } from "./fixture.rule-file-kind.ts"
import { NoBarrelsLint } from "./no-barrels.rule-lint.ts"
import { NoReexportsLint } from "./no-reexports.rule-lint.ts"
import { TestPlacementLint } from "./test-placement.rule-lint.ts"
import { MainInAppsLint } from "./main-in-apps.rule-lint.ts"

export const AllowedFileKindsRule = Rule.make({
  id: "allowed-file-kinds",
  description: RuleDescription.make({
    title: "File kinds",
    category: "Workspace",
    summary:
      "Every file under `packages/*/src`, `apps/*/src`, `tools/*/src` and `test/` (laid out as `feature/` and `platform/`, see `feature-folders`) is one of the declared kinds. Each kind is declared by the rule that introduces it, and `config/file-kind` fails a file of no declared kind.",
    table: {
      head: ["file", "what it holds", "rule"],
      rows: [
        ["`*.component.ts`", "an app's `Html.component`", "`component-files`"],
        [
          "`*.update.ts`, `*.view.ts`, `*.command.ts`, `*.subscription.ts`, `*.route.ts`",
          "the parts of an `@effect/ui` component",
          "`component-parts`"
        ],
        ["`*.make.ts`", "a module's interface: exports `make`", "`make-files`"],
        ["`*.dsl.ts`", "builders for a small language: `CollectionExpression`", "`dsl-files`"],
        ["`*.collection.ts`", "a collection service", "`collection-files`"],
        ["`*.collection-query.ts`", "a query over open collections", "`collection-query-files`"],
        ["`*.atom.ts`", "effect Atoms for a React client", "`atom-files`"],
        ["`*.component.tsx`", "React components", "`react-component-files`"],
        ["`*.table.ts`", "an effect-qb table", "`table-files`"],
        ["`*.shape.ts`", "shape contracts: name, params, row, key", "`shape-files`"],
        ["`*.shape-source.ts`", "a server's source for a shape contract", "`shape-source-files`"],
        ["`*.http-api.ts`", "HttpApi groups and the app's API", "`http-api-files`"],
        ["`*.migration.ts`", "one schema change", "`migration-files`"],
        ["`*.service.ts`", "a `Context.Service` and its layer: effects run here", "`service-files`"],
        ["`*.schema.ts`", "Schemas, Schema classes and their types", "`schema-files`"],
        ["`*.constant.ts`", "plain values and their types", "`constant-files`"],
        ["`*.pure.ts`", "pure getters and composers", "`pure-files`"],
        ["`*.pure.map.ts`", "pure mappers, `mapXToY`", "`pure-files`"],
        ["`*.pure.predicate.ts`", "pure predicates, `is…`, `has…`, `should…`", "`pure-files`"],
        [
          "`*.pure.test.ts`, `*.pure.map.test.ts`, `*.pure.predicate.test.ts`",
          "the test for the pure file next to it",
          "`test-files`"
        ],
        ["`*.build.ts`", "tooling scripts (the commit check)", "`build-files`"],
        ["`*.d.ts`", "type declarations", "`allowed-file-kinds`"],
        [
          "`test/*.test.ts`, `test/*.test-d.ts`, `test/**/*.fixture.ts`",
          "tests and their inputs",
          "`test-files`, `allowed-file-kinds`"
        ],
        ["`main.ts`", "an app's entry (`apps/*` only)", "`reed.config.ts`, `allowed-file-kinds`"]
      ]
    },
    points: [
      'No barrels. No `index.ts` (`no-barrels`), and no `export … from "…"` (`no-reexports`). Packages list each module in `package.json` `exports`.',
      "kebab-case. Every folder and file name is lowercase words joined by `-` (`config/naming`): `feature/query-collection/query-collection.make.ts`, `platform/durable-stream/durable-stream.schema.ts`. So is every package export: `@warp/client/durable-stream-collection`, `@warp/schema/collection-expression-schema` (checked by `tools/lint/test/package-exports.test.ts`).",
      "Tests live in `test/`, except a `*.pure.test.ts`, which sits next to the `*.pure.ts` it tests; `test/` holds only `*.test.ts`, `*.test-d.ts` and `*.fixture.ts` (`test-placement`).",
      "`main.ts` is an app's entry, so it only appears under `apps/` (`main-in-apps`)."
    ],
    sections: [
      {
        heading: "Generated and vendored files",
        paragraphs: [
          "`src/platform/ui/` is owned by weft: `weft add` and `weft theme` write it, with weft's own file names, so lint, format and these rules skip it (`workspace.ignore` in `reed.config.ts`). Change a component there, or run `weft add --overwrite`. The same goes for `*.generated.ts`, written by a tool (reylo's `reylo generate typescript`): regenerate it, never edit it."
        ]
      },
      {
        heading: "Rule folders",
        paragraphs: [
          "A rule lives in a flat `+reed/<rule>/` folder next to the code it covers: `<rule>.rule.ts` holds its description and examples (the examples are the rule tests), and each file kind and lint it uses has its own `<kind>.rule-file-kind.ts` or `<lint>.rule-lint.ts`.",
          "A rule covers files in the folder that holds `+reed/`, and below."
        ]
      }
    ],
    examples: [
      RuleExample.make({
        file: "packages/x/src/feature/size/size.constant.ts",
        code: `export const sizes = ["sm", "md"] as const`
      }),
      RuleExample.make({
        title: "a barrel",
        files: ["packages/x/src/index.ts"],
        flags: NoBarrelsLint
      }),
      RuleExample.make({
        title: "a re-export",
        file: "packages/x/src/feature/shape/re.pure.ts",
        code: `export { make } from "./shape.make.ts"`,
        flags: NoReexportsLint
      }),
      RuleExample.make({
        title: "tests in place",
        files: [
          "packages/x/src/feature/cart/cart.pure.ts",
          "packages/x/src/feature/cart/cart.pure.test.ts",
          "packages/x/test/cart.test.ts",
          "packages/x/test/cart.test-d.ts",
          "packages/x/test/carts.fixture.ts"
        ]
      }),
      RuleExample.make({
        title: "a test outside test/",
        files: ["packages/x/src/feature/cart/cart.test.ts"],
        flags: TestPlacementLint
      }),
      RuleExample.make({
        title: "a pure test in test/",
        files: ["packages/x/test/cart.pure.test.ts"],
        flags: TestPlacementLint
      }),
      RuleExample.make({
        title: "a pure test with nothing to test",
        files: ["packages/x/src/feature/cart/cart.pure.test.ts"],
        flags: TestPlacementLint
      }),
      RuleExample.make({
        title: "source in test/",
        files: ["packages/x/test/cart.make.ts"],
        flags: TestPlacementLint
      }),
      RuleExample.make({
        title: "main.ts in a package",
        files: ["packages/x/src/main.ts"],
        flags: MainInAppsLint
      }),
      RuleExample.make({
        title: "main.ts in an app",
        files: ["apps/x/server/src/main.ts"]
      })
    ]
  }),
  fileKinds: [DFileKind, TestDFileKind, FixtureFileKind],
  linting: [NoBarrelsLint, NoReexportsLint, TestPlacementLint, MainInAppsLint]
})
