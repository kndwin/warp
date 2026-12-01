import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { SchemaFileKind } from "./schema.rule-file-kind.ts"
import { OnlySchemasLint } from "./only-schemas.rule-lint.ts"
import { ImportsLint } from "./imports.rule-lint.ts"

export const SchemaFilesRule = Rule.make({
  id: "schema-files",
  description: RuleDescription.make({
    title: "Schema files",
    category: "File kinds",
    summary:
      "A `*.schema.ts` holds Schemas: the shapes of data, built with `Schema.*`, `Model.*`, or `UiSchema.*` (from `@effect/ui`) for a component's messages. Code that needs a type writes `typeof ToneSchema.Type`; there's no alias (`types-from-schema`).",
    points: [
      "Exports are Schemas, named `…Schema` (`function-names/schema-suffix`).",
      'Schema classes count as Schemas and are named for what they are: errors (`class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()(…)`) and models (`class Todo extends Model.Class<Todo>("Todo")(…)`), though Warp\'s apps use plain `Schema.Struct` rows.',
      "A recursive shape (`Expression`) is declared as a type next to its Schema. Exports are Schemas, plus the plain types of recursive shapes. A function goes in a `*.pure.ts`; a plain value in a `*.constant.ts`.",
      "Imports come from `effect` (and `effect/*`, for `Model` or a type), `@effect/ui`, another `*.schema.ts`, a `*.route.ts` (a `Route` is a Schema, so an app's model can hold its route), or a package export of a schema, named `…-schema` (`@warp/schema/collection-expression-schema`). A schema never pulls in runtime code.",
      "Exported functions in a `*.pure.ts` take their input as one of these Schema types (`pure-files`).",
      "It is a data module, so `pure-files` applies. It has no logic of its own, so it needs no test; the code that decodes with it is tested."
    ],
    examples: [
      RuleExample.make({
        file: "packages/x/src/feature/size/size.schema.ts",
        code: `
          import { Schema } from "effect"

          export const SizeSchema = Schema.Literals(["sm", "md"]).pipe(Schema.annotate({ title: "Size" }))
          export const PointSchema = Schema.Struct({ x: Schema.Number, y: Schema.Number })
        `
      }),
      RuleExample.make({
        title: "an error class",
        file: "packages/x/src/feature/shape/shape.schema.ts",
        code: `
          import { Schema } from "effect"

          export class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()("ShapeNotFound", {
            name: Schema.String
          }) {}
        `
      }),
      RuleExample.make({
        title: "not a Schema",
        file: "packages/x/src/feature/size/size.schema.ts",
        code: `
          import { Schema } from "effect"

          export const SizeSchema = Schema.Literals(["sm", "md"])
          export const sizes = ["sm", "md"] as const
        `,
        flags: OnlySchemasLint
      }),
      RuleExample.make({
        title: "a function",
        file: "packages/x/src/feature/size/size.schema.ts",
        code: `
          import { Schema } from "effect"

          export const decodeSize = Schema.decodeUnknownSync(Schema.Literals(["sm", "md"]))
          export const isSmall = (s: string) => s === "sm"
        `,
        flags: OnlySchemasLint
      }),
      RuleExample.make({
        title: "imports runtime code",
        file: "packages/x/src/feature/config/config.schema.ts",
        code: `
          import { Schema } from "effect"
          import { Shapes } from "./shapes.service.ts"

          export const ConfigSchema = Schema.Struct({ url: Schema.String })
        `,
        flags: ImportsLint
      })
    ]
  }),
  fileKinds: [SchemaFileKind],
  appliesTo: [SchemaFileKind],
  linting: [OnlySchemasLint, ImportsLint]
})
