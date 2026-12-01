import * as RuleFileKind from "@kndwin/reed/RuleFileKind"

export const AtomFileKind = RuleFileKind.make({
  suffix: ".atom.ts",
  exports: { all: /^[A-Z]\w*Atom$/, expected: "…Atom" }
})
