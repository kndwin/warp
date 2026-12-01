import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const isFunction = (node: any) => node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"

const exportedFunctions = (node: any): ReadonlyArray<{ readonly name: string; readonly fn: any }> =>
  Match.value(node.declaration?.type).pipe(
    Match.when("VariableDeclaration", () =>
      node.declaration.declarations
        .filter((v: any) => isFunction(v.init))
        .map((v: any) => ({ name: v.id?.name ?? "", fn: v.init }))
    ),
    Match.when("FunctionDeclaration", () => [{ name: node.declaration.id?.name ?? "", fn: node.declaration }]),
    Match.orElse(() => [])
  )

export default RuleModule.make(import.meta.url, {
  "object-input": Rule.define({
    name: "object-input",
    meta: Rule.meta({
      type: "problem",
      description:
        "A collection query takes one object parameter. See +rule/collection-query-files/collection-query-files.md."
    }),
    create: function* () {
      yield* RuleContext
      return {
        ExportNamedDeclaration: (node: any) =>
          Effect.forEach(
            exportedFunctions(node),
            ({ name, fn }) =>
              Match.value(fn.params.length === 1 && fn.params[0].type === "ObjectPattern").pipe(
                Match.when(true, () => Effect.void),
                Match.orElse(() =>
                  RuleModule.makeReport(
                    fn,
                    `\`${name}\` takes one object parameter: ${name}({ todos, users }). See +rule/collection-query-files/collection-query-files.md.`
                  )
                )
              ),
            { discard: true }
          )
      }
    }
  })
})
