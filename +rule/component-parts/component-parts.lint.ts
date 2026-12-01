import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const isCommandConstructor = (callee: any) =>
  callee?.type === "MemberExpression" &&
  callee.object?.name === "Command" &&
  (callee.property?.name === "make" || callee.property?.name === "Service")

const isPart = (filename: string) => /\.(update|view|subscription|command|route)\.ts$/.test(filename)

const isTypeOnly = (node: any) =>
  node.importKind === "type" ||
  ((node.specifiers ?? []).length > 0 && node.specifiers.every((sp: any) => sp.importKind === "type"))

export default RuleModule.make(import.meta.url, {
  "type-only-definition": Rule.define({
    name: "type-only-definition",
    meta: Rule.meta({
      type: "problem",
      description:
        "A component part imports its component as a type only. See +rule/component-parts/component-parts.md."
    }),
    create: function* () {
      const ctx = yield* RuleContext
      const part = isPart(ctx.filename)
      return {
        ImportDeclaration: (node: any) =>
          Match.value(part && String(node.source?.value ?? "").endsWith(".component.ts") && !isTypeOnly(node)).pipe(
            Match.when(true, () =>
              RuleModule.makeReport(
                node,
                "Import the component with `import type` and take the definition as a parameter: `(def: typeof XDef) => def.view(…)`. A value import is a cycle. See +rule/component-parts/component-parts.md."
              )
            ),
            Match.orElse(() => Effect.void)
          )
      }
    }
  }),
  "commands-in-command-files": Rule.define({
    name: "commands-in-command-files",
    meta: Rule.meta({
      type: "problem",
      description: "Commands are defined only in *.command.ts. See +rule/component-parts/component-parts.md."
    }),
    create: function* () {
      const ctx = yield* RuleContext
      const isCommandFile = ctx.filename.endsWith(".command.ts")
      return {
        CallExpression: (node: any) =>
          Match.value(!isCommandFile && isCommandConstructor(node.callee)).pipe(
            Match.when(true, () =>
              RuleModule.makeReport(
                node,
                "Define Commands in a *.command.ts: effects run only there. See +rule/component-parts/component-parts.md."
              )
            ),
            Match.orElse(() => Effect.void)
          )
      }
    }
  })
})
