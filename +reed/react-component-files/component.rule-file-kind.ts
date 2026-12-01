import * as RuleFileKind from "@kndwin/reed/RuleFileKind"

export const ReactComponentFileKind = RuleFileKind.make({
  suffix: ".component.tsx",
  exports: { all: /^[A-Z]\w*$/, expected: "a PascalCase React component" }
})
