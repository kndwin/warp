import { Match } from "effect"
export const kinds: Readonly<Record<string, ReadonlyArray<string>>> = {
  "allowed-file-kinds": [".ts"],
  "no-comments": [".ts"],
  "no-ternary": [".ts"],
  "types-from-schema": [".ts"],
  "function-names": [
    ".pure.ts",
    ".pure.map.ts",
    ".pure.predicate.ts",
    ".make.ts",
    ".build.ts",
    ".schema.ts",
    ".service.ts"
  ],
  "feature-folders": [".ts"],
  "pure-files": [".pure.ts", ".pure.map.ts", ".pure.predicate.ts", ".make.ts", ".dsl.ts", ".schema.ts", ".constant.ts"],
  "make-files": [".make.ts"],
  "dsl-files": [".dsl.ts"],
  "service-files": [".service.ts"],
  "schema-files": [".schema.ts"],
  "constant-files": [".constant.ts"],
  "test-files": [".test.ts"],
  "build-files": [".build.ts"]
}

export const fileKinds = [
  { suffix: ".make.ts", doc: "make-files" },
  { suffix: ".dsl.ts", doc: "dsl-files" },
  { suffix: ".service.ts", doc: "service-files" },
  { suffix: ".schema.ts", doc: "schema-files" },
  { suffix: ".constant.ts", doc: "constant-files" },
  { suffix: ".pure.map.test.ts", doc: "test-files", colocated: true },
  { suffix: ".pure.predicate.test.ts", doc: "test-files", colocated: true },
  { suffix: ".pure.test.ts", doc: "test-files", colocated: true },
  { suffix: ".pure.map.ts", doc: "pure-files" },
  { suffix: ".pure.predicate.ts", doc: "pure-files" },
  { suffix: ".pure.ts", doc: "pure-files" },
  { suffix: ".build.ts", doc: "build-files" },
  { suffix: ".d.ts" },
  { suffix: ".test.ts", doc: "test-files", test: true },
  { suffix: ".test-d.ts", test: true },
  { suffix: ".fixture.ts", test: true },
  { name: "main.ts" }
] as const

export type FileKind = (typeof fileKinds)[number]

export const allowed = fileKinds
  .map((k) =>
    Match.value<FileKind>(k).pipe(
      Match.when({ name: Match.string }, (named) => named.name),
      Match.orElse((suffixed) => `*${suffixed.suffix}`)
    )
  )
  .join(", ")

export const skipped = /(^|\/)(node_modules|vendor|dist|\.git)\//
