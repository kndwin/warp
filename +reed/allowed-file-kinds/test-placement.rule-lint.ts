import * as RuleLint from "@kndwin/reed/RuleLint"

const colocated = /\.pure(\.map|\.predicate)?\.test\.ts$/

const getProblem = (file: string, files: ReadonlyArray<string>, isTestKind: boolean): string | undefined => {
  if (colocated.test(file)) {
    if (!files.includes(file.replace(/\.test\.ts$/, ".ts"))) {
      return "A *.pure.test.ts sits next to the *.pure.ts it tests."
    }
    return undefined
  }
  if (isTestKind) {
    return "Tests belong in the package's test/ folder; only a *.pure.test.ts sits in src/, next to its *.pure.ts."
  }
  return undefined
}

export const TestPlacementLint = RuleLint.make({
  id: "test-placement",
  message: "src/ holds no tests except a *.pure.test.ts, which sits next to its *.pure.ts.",
  tree: ({ files, kindOf }) =>
    files.flatMap((file) => {
      const message = getProblem(file, files, kindOf(file)?.test === true)
      if (message === undefined) {
        return []
      }
      return [{ file, message }]
    })
})
