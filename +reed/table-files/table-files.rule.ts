import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { TableFileKind } from "./table.rule-file-kind.ts"
import { EffectQbTableLint } from "./effect-qb-table.rule-lint.ts"

export const TableFilesRule = Rule.make({
  id: "table-files",
  description: RuleDescription.make({
    title: "Table files",
    category: "Server",
    summary:
      "A `*.table.ts`, on a server, declares an effect-qb table: its columns, types, keys and defaults. It is the one place a table is defined. A `QbShape` source filters it (`shape-source-files`), handlers query it with effect-qb, and effect-db generates and applies its migrations from it.",
    points: [
      "Every export is a table named `…Table` (`function-names`), made with effect-qb's `Table.make(name, columns)`, optionally piped through table options such as `Check.make(…)` (`effect-qb-table`).",
      'Column names match the shape contract\'s row fields (`"projectId"`), so Warp can rebuild rows from `to_jsonb`.',
      "Migrations are not hand-written: the app's `database` package runs `effectdb migrate generate` over `../server/src/**/*.table.ts` and commits the SQL it writes; `effectdb migrate up` applies it.",
      "It is a data module, so `pure-files` applies: declaring a table runs nothing."
    ],
    examples: [
      RuleExample.make({
        file: "apps/x/server/src/feature/note/note.table.ts",
        code: `
          import { Column, Table } from "effect-qb"

          export const NoteTable = Table.make("notes", { id: Column.text().pipe(Column.primaryKey) })
        `
      }),
      RuleExample.make({
        title: "something other than a table",
        file: "apps/x/server/src/feature/draft/draft.table.ts",
        code: `export const DraftTable = { name: "drafts" }`,
        flags: EffectQbTableLint
      })
    ]
  }),
  fileKinds: [TableFileKind],
  appliesTo: [TableFileKind],
  linting: [EffectQbTableLint]
})
