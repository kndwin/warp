import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { ConfigFileKind } from "./config.rule-file-kind.ts"
import { AlchemyRunFileKind } from "./alchemy-run.rule-file-kind.ts"
import { RuleDefinitionFileKind } from "./rule.rule-file-kind.ts"
import { RuleLintFileKind } from "./rule-lint.rule-file-kind.ts"
import { RuleFileKindFileKind } from "./rule-file-kind.rule-file-kind.ts"
import { OutsideSrcLint } from "./outside-src.rule-lint.ts"

export const ConfigFilesRule = Rule.make({
  id: "config-files",
  description: RuleDescription.make({
    title: "Config files",
    category: "Workspace",
    summary:
      "Tool config (`*.config.ts`, `alchemy.run.ts`) and the rule files in `+reed/` sit outside `src/`, and Reed checks them too (`workspace.include` in `reed.config.ts`), so `no-comments`, `no-record-casts`, `no-ternary` and `block-statements` hold everywhere.",
    table: {
      head: ["file", "what it holds"],
      rows: [
        ["`*.config.ts`", "a tool's config: Vite, Vitest, oxlint, Weft, Reed, effectdb"],
        ["`alchemy.run.ts`", "the docs' Cloudflare deploy"],
        ["`+reed/<rule>/<rule>.rule.ts`", "a rule: its description and examples"],
        ["`+reed/<rule>/*.rule-lint.ts`", "one lint"],
        ["`+reed/<rule>/*.rule-file-kind.ts`", "one file kind"]
      ]
    },
    points: ["They never live in `src/` (`outside-src`)."],
    examples: [
      RuleExample.make({
        file: "packages/x/vitest.config.ts",
        code: `
          import { defineConfig } from "vitest/config"

          export default defineConfig({ test: { include: ["test/**/*.test.ts"] } })
        `
      }),
      RuleExample.make({
        title: "a config file in src/",
        files: ["packages/x/src/vitest.config.ts"],
        flags: OutsideSrcLint
      })
    ]
  }),
  fileKinds: [ConfigFileKind, AlchemyRunFileKind, RuleDefinitionFileKind, RuleLintFileKind, RuleFileKindFileKind],
  linting: [OutsideSrcLint]
})
