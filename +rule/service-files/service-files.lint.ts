import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const rootOf = (node: any): string | undefined => {
  if (node?.type === "Identifier") {
    return node.name
  }
  if (node?.type === "MemberExpression") {
    return rootOf(node.object)
  }
  if (node?.type === "CallExpression") {
    return rootOf(node.callee)
  }
  return undefined
}

const isService = (d: any) => d.type === "ClassDeclaration" && rootOf(d.superClass) === "Context"

const message =
  "A *.service.ts exports Context.Service classes only: put the layer on the class as a static. See +rule/service-files/service-files.md."

export default RuleModule.make(import.meta.url, {
  "only-services": Rule.define({
    name: "only-services",
    meta: Rule.meta({
      type: "problem",
      description: "A *.service.ts exports Context.Service classes. See +rule/service-files/service-files.md."
    }),
    create: function* () {
      yield* RuleContext
      return {
        ExportNamedDeclaration: (node: any) => {
          const d = node.declaration
          if (d === null || d === undefined || d.type.startsWith("TS")) {
            return Effect.void
          }
          return Match.value(isService(d)).pipe(
            Match.when(true, () => Effect.void),
            Match.orElse(() => RuleModule.makeReport(node, message))
          )
        }
      }
    }
  })
})
