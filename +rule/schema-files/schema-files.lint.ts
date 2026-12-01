import * as Effect from "effect/Effect"
import * as Match from "effect/Match"
import { Rule, RuleContext } from "effect-oxlint"
import * as RuleModule from "../../tools/lint/src/platform/rule-module/rule-module.make.ts"

const schemaRoots = new Set(["Schema", "UiSchema", "Model"])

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
  if (node?.type === "TSAsExpression" || node?.type === "TSSatisfiesExpression") {
    return rootOf(node.expression)
  }
  return undefined
}

const allowedImport = (source: string) =>
  source === "effect" ||
  source.startsWith("effect/") ||
  source === "@effect/ui" ||
  (source.startsWith(".") && source.endsWith(".schema.ts")) ||
  (source.startsWith(".") && source.endsWith(".route.ts")) ||
  /^@[\w-]+\/[\w-]+\/([\w-]+-)?schema$/.test(source)

const isSchemaClass = (d: any) => d.type === "ClassDeclaration" && schemaRoots.has(rootOf(d.superClass) ?? "")

export default RuleModule.make(import.meta.url, {
  "only-schemas": Rule.define({
    name: "only-schemas",
    meta: Rule.meta({
      type: "problem",
      description: "A *.schema.ts exports only Schemas and their types. See +rule/schema-files/schema-files.md."
    }),
    create: function* () {
      yield* RuleContext
      return {
        ExportNamedDeclaration: (node: any) => {
          const d = node.declaration
          if (d === null || d === undefined || d.type.startsWith("TS")) {
            return Effect.void
          }
          const ok =
            isSchemaClass(d) ||
            (d.type === "VariableDeclaration" &&
              d.declarations.every(
                (v: any) => v.init?.type === "CallExpression" && schemaRoots.has(rootOf(v.init) ?? "")
              ))
          return Match.value(ok).pipe(
            Match.when(true, () => Effect.void),
            Match.orElse(() =>
              RuleModule.makeReport(
                node,
                "Export only Schemas, built with Schema.* or Model.*, or classes extending them. See +rule/schema-files/schema-files.md."
              )
            )
          )
        }
      }
    }
  }),
  imports: Rule.define({
    name: "imports",
    meta: Rule.meta({
      type: "problem",
      description: "A *.schema.ts imports only effect and other schemas. See +rule/schema-files/schema-files.md."
    }),
    create: function* () {
      yield* RuleContext
      return {
        ImportDeclaration: (node: any) =>
          Match.value(allowedImport(String(node.source?.value ?? ""))).pipe(
            Match.when(true, () => Effect.void),
            Match.orElse(() =>
              RuleModule.makeReport(
                node,
                "Import only from effect (or effect/*), another *.schema.ts or a *.route.ts. See +rule/schema-files/schema-files.md."
              )
            )
          )
      }
    }
  })
})
