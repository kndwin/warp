import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { PrefixLint } from "./prefix.rule-lint.ts"
import { MappersInMapFilesLint } from "./mappers-in-map-files.rule-lint.ts"
import { SchemaSuffixLint } from "./schema-suffix.rule-lint.ts"

export const FunctionNamesRule = Rule.make({
  id: "function-names",
  description: RuleDescription.make({
    title: "Function names",
    category: "Code style",
    summary:
      "A function's name says what kind of thing it is, and the file kind it lives in decides which names are allowed. Read a call site and you know what it does without opening the file.",
    table: {
      head: ["file", "exported functions are named", "e.g."],
      rows: [
        [
          "`*.pure.ts`",
          "`get…` derives or looks up a value; `compose…` builds new data",
          "`getColumns`, `composeNormalized`"
        ],
        ["`*.pure.map.ts`", "`mapXToY`: turns one representation into another", "`mapExpressionToFragment`"],
        ["`*.pure.predicate.ts`", "`is…`, `has…`, `should…`: answers yes or no", "`isConventionalSubject`"],
        [
          "`*.make.ts`",
          "`make`, `make…` for another constructor, or `Service` for a class",
          "`Shape.make`, `SqlShape.make`"
        ],
        ["`*.build.ts`", "`make`, `load`, `run`, `compile`, `watch` or `scan`, for Effects", "`loadSubjects`"],
        ["`*.service.ts`", "every export is a PascalCase `Context.Service`", "`Shapes`, `Mutations`, `WarpClient`"],
        [
          "`*.schema.ts`",
          "every Schema is named `…Schema`; Schema classes are named for what they are",
          "`ShapeMessageSchema`, `ShapeNotFound`"
        ],
        ["`*.collection.ts`", "every export is a collection definition named `…Collection`", "`TodoCollection`"],
        ["`*.table.ts`", "every export is an effect-qb table named `…Table`", "`IssueTable`"],
        ["`*.shape.ts`", "every export is a shape contract named `…Shape`", "`IssueShape`"],
        ["`*.shape-source.ts`", "every export is a shape source named `…ShapeSource`", "`IssueShapeSource`"],
        ["`*.http-api.ts`", "every export is an HttpApi group or API, `…Group` or `…Api`", "`TodosGroup`, `AppApi`"],
        [
          "`*.collection-query.ts`",
          "every export is a collection query named `…CollectionQuery`",
          "`TodoItemsCollectionQuery`"
        ],
        ["`*.migration.ts`", "every export is a migration Effect named `…Migration`", "`CreateTodosMigration`"],
        ["`*.atom.ts`", "every export is an Atom named `…Atom`", "`IssueItemsAtom`"],
        ["`*.component.tsx`", "every export is a PascalCase React component", "`IssueBoard`"],
        [
          "`*.component.ts`",
          "a PascalCase component and its `…Def`, or `on…` for a handler",
          "`TodoListDef`, `TodoList`"
        ],
        ["`*.command.ts`", "every export is a `Command.Service` named `…Command`", "`InsertTodoCommand`"],
        ["`*.update.ts`, …", "the component parts (`component-parts`)", "`update`, `view`, `subscriptions`"],
        [
          "`*.dsl.ts`",
          "short builder names that read like the language they build (`dsl-files`)",
          "`CollectionExpression.eq`"
        ]
      ]
    },
    points: [
      "Each file kind declares its naming with `RuleFileKind.make({ exports: { functions, all, expected } })`: `functions` applies to exported functions (an `Effect.fn(…)` counts), `all` to every export. Types are never checked.",
      "`get` versus `map`: a mapper only converts its input (a `CollectionExpression` → a SQL fragment). A getter derives something using other data. When in doubt, if the name reads naturally as `mapXToY`, it's a mapper.",
      "A `*.make.ts` or `*.service.ts` keeps no mapper of its own (`toUser`, `mapRow`): it imports a `mapXToY` from a `*.pure.map.ts`, where it's tested (`mappers-in-map-files`).",
      "Exported Schemas in a `*.schema.ts` end in `Schema`, and their type is `typeof XSchema.Type` (`schema-suffix`). Schema classes (`class ShapeNotFound extends Schema.TaggedError…`) keep their own names.",
      "`Service` follows effect's own idiom (`Context.Service`, `Command.Service`): a `*.make.ts` may export a `Service` that builds a `Context.Service` class, as `DurableStreamCollection.Service` does."
    ],
    sections: [
      {
        heading: "Naming",
        paragraphs: [
          "Names follow the naming cheatsheet (github.com/kettanaito/naming-cheatsheet): action, then high context, then low context, with no contractions. `set`, `reset`, `remove`, `delete` and `handle` change things, so they never name a pure function."
        ]
      }
    ],
    examples: [
      RuleExample.make({
        title: "a mapper",
        file: "packages/x/src/feature/initials/initials.pure.map.ts",
        code: `
          import type { MapNameToInitialsInputSchema } from "./initials.schema.ts"

          export const mapNameToInitials = ({ name }: typeof MapNameToInitialsInputSchema.Type) => name.slice(0, 2)
        `
      }),
      RuleExample.make({
        title: "a Schema",
        file: "packages/x/src/feature/page/page.schema.ts",
        code: `
          import { Schema } from "effect"

          export const PageSchema = Schema.Struct({ id: Schema.String })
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
        title: "a getter in a map file",
        file: "packages/x/src/feature/name/name.pure.map.ts",
        code: `
          import type { NameInputSchema } from "./name.schema.ts"

          export const getInitials = ({ name }: typeof NameInputSchema.Type) => name.slice(0, 2)
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a mapper in a predicate file",
        file: "packages/x/src/feature/scope/scope.pure.predicate.ts",
        code: `
          import type { ScopeInputSchema } from "./scope.schema.ts"

          export const mapPathToScope = ({ path }: typeof ScopeInputSchema.Type) => path.length > 0
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a helper in a make file",
        file: "packages/x/src/feature/point/point.make.ts",
        code: `
          export const make = (x: number) => ({ x })
          export const flag = () => make(0)
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "an Effect.fn in a build file",
        file: "packages/x/src/feature/files/files.build.ts",
        code: `
          import { Effect } from "effect"

          export const files = Effect.fn("files")(function* () {
            return yield* Effect.succeed([])
          })
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a lowercase export in a service file",
        file: "packages/x/src/feature/clock/clock.service.ts",
        code: `export const layer = () => 1`,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a Schema without the suffix",
        file: "packages/x/src/feature/card/card.schema.ts",
        code: `
          import { Schema } from "effect"

          export const Page = Schema.Struct({ id: Schema.String })
        `,
        flags: SchemaSuffixLint
      }),
      RuleExample.make({
        title: "a command without the suffix",
        file: "packages/x/src/feature/todo/insert-todo.command.ts",
        code: `
          import { Command } from "@effect/ui"

          export class InsertTodo extends Command.Service<InsertTodo>()("InsertTodo", { args: {} }) {}
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a mapper in a make file",
        file: "packages/x/src/feature/user/user.make.ts",
        code: `
          const toUser = ({ name }: { readonly name: string }) => ({ name })

          export const make = () => toUser({ name: "Ada" })
        `,
        flags: MappersInMapFilesLint
      }),
      RuleExample.make({
        title: "a collection definition without the suffix",
        file: "packages/x/src/feature/tag/tag.collection.ts",
        code: `
          import * as QueryCollection from "@warp/client/query-collection"
          import { TagShape } from "@warp/rules-shared/domain"

          export const tags = QueryCollection.makeDefinition({ shape: TagShape })
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a collection query without the suffix",
        file: "packages/x/src/feature/todo/todo.collection-query.ts",
        code: `export const openTodos = ({ rows }: { readonly rows: ReadonlyArray<number> }) => rows`,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a table without the suffix",
        file: "packages/x/src/feature/memo/memo.table.ts",
        code: `
          import { Column, Table } from "effect-qb"

          export const memos = Table.make("memos", { id: Column.text().pipe(Column.primaryKey) })
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a shape contract without the suffix",
        file: "packages/x/src/feature/memo/memo.shape.ts",
        code: `
          import * as Shape from "@warp/schema/shape"
          import { Schema } from "effect"

          export const memos = Shape.make("memos", { params: {}, row: Schema.Struct({ id: Schema.String }), key: "id" })
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a shape source without the suffix",
        file: "packages/x/src/feature/memo/memo.shape-source.ts",
        code: `
          import * as SqlShape from "@warp/server/sql-shape"

          export const memos = SqlShape.make(null as never, { table: "memos", whereSql: (sql) => sql\`true\` })
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "an HttpApi group without the suffix",
        file: "packages/x/src/feature/memo/memo.http-api.ts",
        code: `
          import { HttpApiGroup } from "effect/http-api"

          export const memos = HttpApiGroup.make("memos")
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a migration without the suffix",
        file: "packages/x/src/feature/tag/tag.migration.ts",
        code: `
          import { Effect } from "effect"

          export const createTags = Effect.void
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "an Atom without the suffix",
        file: "packages/x/src/feature/total/total.atom.ts",
        code: `
          import { Atom } from "effect/reactivity"

          export const total = Atom.make(0)
        `,
        flags: PrefixLint
      }),
      RuleExample.make({
        title: "a lowercase React component",
        file: "packages/x/src/feature/greeting/greeting.component.tsx",
        code: `export const greeting = () => <p>Hi</p>`,
        flags: PrefixLint
      })
    ]
  }),
  linting: [PrefixLint, MappersInMapFilesLint, SchemaSuffixLint]
})
