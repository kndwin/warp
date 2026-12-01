import { Match } from "effect"
export const kinds: Readonly<Record<string, ReadonlyArray<string>>> = {
  "allowed-file-kinds": [".ts", ".tsx"],
  "no-comments": [".ts", ".tsx"],
  "no-ternary": [".ts", ".tsx"],
  "types-from-schema": [".ts", ".tsx"],
  "function-names": [
    ".pure.ts",
    ".pure.map.ts",
    ".pure.predicate.ts",
    ".make.ts",
    ".build.ts",
    ".schema.ts",
    ".service.ts",
    ".collection.ts",
    ".table.ts",
    ".shape.ts",
    ".shape-source.ts",
    ".http-api.ts",
    ".collection-query.ts",
    ".atom.ts",
    ".component.tsx",
    ".migration.ts",
    ".component.ts",
    ".update.ts",
    ".view.ts",
    ".command.ts",
    ".subscription.ts",
    ".route.ts"
  ],
  "component-parts": [".update.ts", ".view.ts", ".command.ts", ".subscription.ts", ".route.ts", ".component.ts"],
  "component-files": [".component.ts"],
  "feature-folders": [".ts", ".tsx"],
  "pure-files": [
    ".pure.ts",
    ".pure.map.ts",
    ".pure.predicate.ts",
    ".make.ts",
    ".dsl.ts",
    ".collection.ts",
    ".table.ts",
    ".shape.ts",
    ".shape-source.ts",
    ".http-api.ts",
    ".collection-query.ts",
    ".migration.ts",
    ".update.ts",
    ".view.ts",
    ".route.ts",
    ".schema.ts",
    ".constant.ts"
  ],
  "make-files": [".make.ts"],
  "dsl-files": [".dsl.ts"],
  "collection-files": [".collection.ts"],
  "atom-files": [".atom.ts"],
  "react-component-files": [".component.tsx"],
  "table-files": [".table.ts"],
  "shape-files": [".shape.ts"],
  "shape-source-files": [".shape-source.ts"],
  "http-api-files": [".http-api.ts"],
  "collection-query-files": [".collection-query.ts"],
  "migration-files": [".migration.ts"],
  "block-statements": [".ts", ".tsx"],
  "no-record-casts": [".ts", ".tsx"],
  "service-files": [".service.ts"],
  "schema-files": [".schema.ts"],
  "constant-files": [".constant.ts"],
  "test-files": [".test.ts"],
  "build-files": [".build.ts"]
}

export const fileKinds = [
  { suffix: ".component.ts", doc: "component-files" },
  { suffix: ".update.ts", doc: "component-parts" },
  { suffix: ".view.ts", doc: "component-parts" },
  { suffix: ".command.ts", doc: "component-parts" },
  { suffix: ".subscription.ts", doc: "component-parts" },
  { suffix: ".route.ts", doc: "component-parts" },
  { suffix: ".make.ts", doc: "make-files" },
  { suffix: ".dsl.ts", doc: "dsl-files" },
  { suffix: ".collection.ts", doc: "collection-files" },
  { suffix: ".atom.ts", doc: "atom-files" },
  { suffix: ".component.tsx", doc: "react-component-files" },
  { suffix: ".table.ts", doc: "table-files" },
  { suffix: ".shape.ts", doc: "shape-files" },
  { suffix: ".shape-source.ts", doc: "shape-source-files" },
  { suffix: ".http-api.ts", doc: "http-api-files" },
  { suffix: ".collection-query.ts", doc: "collection-query-files" },
  { suffix: ".migration.ts", doc: "migration-files" },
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
  { name: "main.ts" },
  { name: "main.tsx" }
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

export const skipped = /((^|\/)(node_modules|vendor|dist|\.git|platform\/ui)\/|\.generated\.ts$)/
