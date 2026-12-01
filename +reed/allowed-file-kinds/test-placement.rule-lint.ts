import * as RuleLint from "@kndwin/reed/RuleLint"

const colocated = /\.pure(\.map|\.predicate)?\.test\.ts$/

const inTest = (file: string): boolean => /\/test\//.test(file)

const getProblem = (file: string, files: ReadonlyArray<string>, isTestKind: boolean): string | undefined => {
  if (colocated.test(file)) {
    if (inTest(file)) {
      return "test/ holds *.test.ts, *.test-d.ts and *.fixture.ts; a *.pure.test.ts sits next to its *.pure.ts."
    }
    if (!files.includes(file.replace(/\.test\.ts$/, ".ts"))) {
      return "A *.pure.test.ts sits next to the *.pure.ts it tests."
    }
    return undefined
  }
  if (isTestKind && !inTest(file)) {
    return "Tests belong in test/ (or next to a *.pure.ts)."
  }
  if (!isTestKind && inTest(file)) {
    return "test/ holds only *.test.ts, *.test-d.ts and *.fixture.ts."
  }
  return undefined
}

export const TestPlacementLint = RuleLint.make({
  id: "test-placement",
  message: "Tests live in test/, except a *.pure.test.ts, which sits next to its *.pure.ts.",
  tree: ({ files, kindOf }) =>
    files.flatMap((file) => {
      const message = getProblem(file, files, kindOf(file)?.test === true)
      if (message === undefined) {
        return []
      }
      return [{ file, message }]
    })
})
