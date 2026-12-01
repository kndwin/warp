import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { NoTypeAliasesLint } from "./no-type-aliases.rule-lint.ts"
import { NoPlainShapesLint } from "./no-plain-shapes.rule-lint.ts"

export const TypesFromSchemaRule = Rule.make({
  id: "types-from-schema",
  description: RuleDescription.make({
    title: "Types from Schemas",
    category: "Code style",
    summary:
      "A data shape is declared once, as a Schema, and its type is derived from it: `const render = (page: typeof PageSchema.Type) => page.title`.",
    points: [
      "The type isn't given a name of its own: `export type Page = typeof PageSchema.Type` is an error (`no-type-aliases`). Write `typeof PageSchema.Type` where it's used, so every use points at the Schema.",
      "So in `src/` and `test/` of every package and app, outside `*.schema.ts`, there are no plain `interface X { … }` or `type X = { … }` object shapes (`no-plain-shapes`). Declare the Schema in a `*.schema.ts` (`schema-files`) and use `typeof XSchema.Type`.",
      "Unions of literals are Schemas too (`Schema.Literals([...])`); the rule doesn't check them, but the code follows it."
    ],
    sections: [
      {
        heading: "Types that stay plain",
        paragraphs: [
          "Some types are not data and can't be Schemas. These stay plain types:",
          "generic types: `Table<Name, M, PK>`, `Shape<Name, T, P, C>`, `Col<A>`;",
          "types with functions or methods: `Collection<Row>` (`insert`, `update`, `delete`);",
          "type-level helpers: computed keys, indexed access, conditional and mapped types, and instances of other generic types (`Meta<P, K>`, `Variant<any, any>`);",
          "interfaces that `extends` another type (`QueryCollection<Row> extends Collection<Row>`);",
          "recursive shapes, which are declared next to their Schema in the `*.schema.ts`."
        ]
      }
    ],
    examples: [
      RuleExample.make({
        file: "packages/x/src/feature/page/page.make.ts",
        code: `
          import type { PageSchema } from "./page.schema.ts"

          export interface Renderable {
            readonly render: (page: typeof PageSchema.Type) => string
          }
          export interface Box<A> {
            readonly value: A
          }
          export const make = (page: typeof PageSchema.Type): Box<typeof PageSchema.Type> => ({ value: page })
        `
      }),
      RuleExample.make({
        title: "a plain data shape",
        file: "packages/x/src/feature/page/page.constant.ts",
        code: `
          export interface Page {
            readonly id: string
            readonly title: string
          }
          export const home: Page = { id: "home", title: "Home" }
        `,
        flags: NoPlainShapesLint
      }),
      RuleExample.make({
        title: "an alias for a Schema's type",
        file: "packages/x/src/feature/page/page.schema.ts",
        code: `
          import { Schema } from "effect"

          export const PageSchema = Schema.Struct({ id: Schema.String })
          export type Page = typeof PageSchema.Type
        `,
        flags: NoTypeAliasesLint
      })
    ]
  }),
  linting: [NoTypeAliasesLint, NoPlainShapesLint]
})
