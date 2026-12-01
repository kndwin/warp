import * as RuleLint from "@kndwin/reed/RuleLint"

const isTopLevel = (node: any): boolean => node.parent?.type === "Program" || node.parent?.parent?.type === "Program"

export const NoModuleStateLint = RuleLint.make({
  id: "no-module-state",
  message: "Importing a data file does nothing: no top-level `let` or `var`, and no statements that run on import.",
  check: ({ kind, report }) => {
    if (kind?.pure !== true) {
      return {}
    }
    return {
      VariableDeclaration: (node) => {
        if (isTopLevel(node) && node.kind !== "const") {
          report(node, `Top-level \`${node.kind}\` is module state: use const.`)
        }
      },
      ExpressionStatement: (node) => {
        if (node.parent?.type === "Program" && !node.directive) {
          report(node, "Top-level statements run on import.")
        }
      }
    }
  }
})
