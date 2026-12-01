import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const isFunction = (node: any) => node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"

const message =
  "A *.dsl.ts exports builder functions and types only: values go in a *.constant.ts. See +rule/dsl-files/dsl-files.md."

export default RuleModule.make(import.meta.url, {
  builders: Rule.define({
    name: "builders",
    meta: Rule.meta({
      type: "problem",
      description: "A *.dsl.ts exports only builder functions and types. See +rule/dsl-files/dsl-files.md."
    }),
    create: function* () {
      yield* RuleContext
      return {
        ExportNamedDeclaration: (node: any) => {
          const d = node.declaration
          if (d === null || d === undefined || d.type.startsWith("TS")) {
            return Effect.void
          }
          if (d.type === "FunctionDeclaration") {
            return Effect.void
          }
          if (d.type !== "VariableDeclaration") {
            return RuleModule.makeReport(node, message)
          }
          return Match.value(d.declarations.every((v: any) => isFunction(v.init))).pipe(
            Match.when(true, () => Effect.void),
            Match.orElse(() => RuleModule.makeReport(node, message))
          )
        }
      }
    }
  })
})
