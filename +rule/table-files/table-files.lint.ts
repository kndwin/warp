import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const isTableMake = (init: any): boolean =>
  init?.type === "CallExpression" &&
  init.callee?.type === "MemberExpression" &&
  ((init.callee.object?.name === "Table" && init.callee.property?.name === "make") ||
    (init.callee.property?.name === "pipe" && isTableMake(init.callee.object)))

export default RuleModule.make(import.meta.url, {
  "effect-qb-table": Rule.define({
    name: "effect-qb-table",
    meta: Rule.meta({
      type: "problem",
      description: "A *.table.ts exports effect-qb tables made with Table.make. See +rule/table-files/table-files.md."
    }),
    create: function* () {
      const ctx = yield* RuleContext
      const governed = ctx.filename.endsWith(".table.ts")
      return {
        ExportNamedDeclaration: (node: any) =>
          Effect.forEach(
            Match.value(governed && node.declaration?.type === "VariableDeclaration").pipe(
              Match.when(true, () => node.declaration.declarations),
              Match.orElse(() => [])
            ),
            (declarator: any) =>
              Match.value(isTableMake(declarator.init)).pipe(
                Match.when(true, () => Effect.void),
                Match.orElse(() =>
                  RuleModule.makeReport(
                    declarator,
                    'Export an effect-qb table: `export const XTable = Table.make("x", { … })`. See +rule/table-files/table-files.md.'
                  )
                )
              ),
            { discard: true }
          )
      }
    }
  })
})
