# rule: function names

A function's name says what kind of thing it is, and the file kind it lives in decides which
names are allowed. Read a call site and you know what it does without opening the file.

| file                    | exported functions are named                                      | e.g.                                                                                                   |
| :---------------------- | :---------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `*.pure.ts`             | `get…` derives or looks up a value; `compose…` builds new data    | `getColumns`, `composeNormalized`                                                                      |
| `*.pure.map.ts`         | `mapXToY`: turns one representation into another                  | `mapExpressionToFragment`, `mapExpressionToPredicate`                                                  |
| `*.pure.predicate.ts`   | `is…`, `has…`, `should…`: answers yes or no                       | `isConventionalSubject`                                                                                |
| `*.make.ts`             | `make`, `make…` for another constructor, or `Service` for a class | `Shape.make`, `SqlShape.make`, `QbShape.make`                                                          |
| `*.build.ts`            | `make`, `load`, `run`, `compile`, `watch` or `scan`, for Effects  | `scanRuleFiles`, `loadSubjects`                                                                        |
| `*.service.ts`          | every export is a PascalCase `Context.Service`                    | `Shapes`, `Mutations`, `WarpClient`                                                                    |
| `*.schema.ts`           | every export is a Schema named `…Schema`                          | `ShapeMessageSchema`                                                                                   |
| `*.collection.ts`       | every export is a collection definition named `…Collection`       | `TodoCollection`, `UserCollection`                                                                     |
| `*.table.ts`            | every export is an effect-qb table named `…Table`                 | `IssueTable`, `MemberTable`                                                                            |
| `*.shape.ts`            | every export is a shape contract named `…Shape`                   | `TodoShape`, `IssueShape`                                                                              |
| `*.shape-source.ts`     | every export is a shape source named `…ShapeSource`               | `TodoShapeSource`, `IssueShapeSource`                                                                  |
| `*.http-api.ts`         | every export is an HttpApi group or API, `…Group` or `…Api`       | `TodosGroup`, `AppApi`                                                                                 |
| `*.collection-query.ts` | every export is a collection query named `…CollectionQuery`       | `TodoItemsCollectionQuery`                                                                             |
| `*.migration.ts`        | every export is a migration Effect named `…Migration`             | `CreateTodosMigration`                                                                                 |
| `*.component.ts`        | a PascalCase component and its `…Def`, or `on…` for a handler     | `TodoListDef`, `TodoList`                                                                              |
| `*.command.ts`          | every export is a `Command.Service` named `…Command`              | `InsertTodoCommand`                                                                                    |
| `*.update.ts`, …        | the component parts (`+rule/component-parts/component-parts.md`)  | `update`, `view`, `subscriptions`                                                                      |
| `*.dsl.ts`              | short builder names that read like the language they build        | `CollectionExpression.eq`, `CollectionExpression.and`, `CollectionExpression.isIn` (`+rule/dsl-files`) |

`get` versus `map`: a mapper only converts its input (a `CollectionExpression` → a SQL fragment). A getter
derives something using other data. When in doubt, if the name reads naturally as `mapXToY`,
it's a mapper. A `*.make.ts` or `*.service.ts` keeps no mapper of its own (`toUser`, `mapRow`): it
imports a `mapXToY` from a `*.pure.map.ts`, where it's tested.

Names follow [the naming cheatsheet](https://github.com/kettanaito/naming-cheatsheet): action,
then high context, then low context, with no contractions. `set`, `reset`, `remove`, `delete`
and `handle` change things, so they never name a pure function.

`Service` follows effect's own idiom (`Context.Service`, `Command.Service`): a `*.make.ts` may export a
`Service` that builds a `Context.Service` class, as `DurableStreamCollection.Service` does.

## ✅ a mapper

```ts good path=packages/__rules__/src/initials.pure.map.ts
import type { MapNameToInitialsInputSchema } from "./initials.schema.ts"

export const mapNameToInitials = ({ name }: typeof MapNameToInitialsInputSchema.Type) => name.slice(0, 2)
```

## ✅ a Schema

```ts good path=packages/__rules__/src/page.schema.ts
import { Schema } from "effect"

export const PageSchema = Schema.Struct({ id: Schema.String })
```

## ❌ a getter in a map file → function-names/prefix

```ts bad path=packages/__rules__/src/name.pure.map.ts
import type { NameInputSchema } from "./name.schema.ts"

export const getInitials = ({ name }: typeof NameInputSchema.Type) => name.slice(0, 2)
```

## ❌ a mapper in a predicate file → function-names/prefix

```ts bad path=packages/__rules__/src/scope.pure.predicate.ts
import type { ScopeInputSchema } from "./scope.schema.ts"

export const mapPathToScope = ({ path }: typeof ScopeInputSchema.Type) => path.length > 0
```

## ❌ a helper in a make file → function-names/prefix

```ts bad path=packages/__rules__/src/point.make.ts
export const make = (x: number) => ({ x })
export const flag = () => make(0)
```

## ❌ a lowercase export in a service file → function-names/prefix

```ts bad path=packages/__rules__/src/clock.service.ts
export const layer = () => 1
```

## ❌ a Schema without the suffix → function-names/schema-suffix

```ts bad path=packages/__rules__/src/card.schema.ts
import { Schema } from "effect"

export const Page = Schema.Struct({ id: Schema.String })
```

## ❌ a command without the suffix → function-names/prefix

```ts bad path=packages/__rules__/src/insert-todo.command.ts
import { Command } from "@effect/ui"

export class InsertTodo extends Command.Service<InsertTodo>()("InsertTodo", { args: {} }) {}
```

## ❌ a mapper in a make file → function-names/mappers-in-map-files

```ts bad path=packages/__rules__/src/user.make.ts
const toUser = ({ name }: { readonly name: string }) => ({ name })

export const make = () => toUser({ name: "Ada" })
```
