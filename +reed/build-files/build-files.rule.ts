import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { BuildFileKind } from "./build.rule-file-kind.ts"

export const BuildFilesRule = Rule.make({
  id: "build-files",
  description: RuleDescription.make({
    title: "Build files",
    category: "File kinds",
    summary:
      "A `*.build.ts` is tooling: a script run by Bun during development or CI, such as the commit check. It never ships in a `@warp/*` package.",
    points: [
      "It may use `node:*`, the file system and child processes.",
      "Logic that can be pure goes in a `*.pure.ts` with its test (`commit.pure.ts`, `commit.pure.predicate.ts`). The `.build.ts` files only load inputs, run programs and report.",
      "Exported functions are named `make`, `load`, `run`, `compile`, `watch` or `scan` (`function-names`)."
    ],
    examples: [
      RuleExample.make({
        file: "tools/x/src/feature/config/config.build.ts",
        code: `
          import { readFileSync } from "node:fs"

          export const loadConfig = (path: string) => JSON.parse(readFileSync(path, "utf8"))
        `
      })
    ]
  }),
  fileKinds: [BuildFileKind]
})
