import * as RuleLint from "@kndwin/reed/RuleLint"

const isFunction = (node: any) => node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression"

export const BuildersLint = RuleLint.make({
  id: "builders",
  message: "A *.dsl.ts exports builder functions and types only: values go in a *.constant.ts.",
  check: ({ report }) => ({
    ExportNamedDeclaration: (node) => {
      const d = node.declaration
      if (d === null || d === undefined || d.type.startsWith("TS") || d.type === "FunctionDeclaration") {
        return
      }
      if (d.type !== "VariableDeclaration" || !d.declarations.every((v: any) => isFunction(v.init))) {
        report(node)
      }
    }
  })
})
