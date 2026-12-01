import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const isTypeDeclaration = (node: any) =>
  node.exportKind === "type" ||
  ["TSTypeAliasDeclaration", "TSInterfaceDeclaration"].includes(node.declaration?.type ?? "")

export default RuleModule.make(import.meta.url, {
  "no-type-exports": Rule.define({
    name: "no-type-exports",
    meta: Rule.meta({
      type: "problem",
      description: "A *.collection.ts exports collections only. See +rule/collection-files/collection-files.md."
    }),
    create: function* () {
      const ctx = yield* RuleContext
      const governed = ctx.filename.endsWith(".collection.ts")
      return {
        ExportNamedDeclaration: (node: any) =>
          Match.value(governed && isTypeDeclaration(node)).pipe(
            Match.when(true, () =>
              RuleModule.makeReport(
                node,
                "Don't export a row type from a collection: write `Shape.Row<typeof XShape>` or `typeof XSchema.Type` where it's used. See +rule/collection-files/collection-files.md."
              )
            ),
            Match.orElse(() => Effect.void)
          )
      }
    }
  })
})
