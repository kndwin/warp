import * as RuleLint from "@kndwin/reed/RuleLint"

const isAllowed = (source: string): boolean =>
  source === "effect" ||
  source.startsWith("effect/") ||
  source === "@effect/ui" ||
  (source.startsWith(".") && source.endsWith(".schema.ts")) ||
  (source.startsWith(".") && source.endsWith(".route.ts")) ||
  /^@[\w-]+\/[\w-]+\/([\w-]+-)?schema$/.test(source)

export const ImportsLint = RuleLint.make({
  id: "imports",
  message:
    "A *.schema.ts imports only from effect (or effect/*), @effect/ui, another *.schema.ts, a *.route.ts or a …-schema package export.",
  check: ({ report }) => ({
    ImportDeclaration: (node) => {
      if (!isAllowed(String(node.source?.value ?? ""))) {
        report(node)
      }
    }
  })
})
