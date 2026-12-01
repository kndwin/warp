# rule: file kinds

Every file under `packages/*/src` (laid out as `feature/` and `platform/`, see
`+rule/feature-folders/feature-folders.md`), `apps/*/src`, `tools/*/src` and `test/` is one of these
kinds. Each kind with a rule has `+rule/<kind>/<kind>.md` in its folder or an ancestor, and lint
fails without one.

| file                                                                          | what it holds                                         | rule                                             |
| :---------------------------------------------------------------------------- | :---------------------------------------------------- | :----------------------------------------------- |
| `*.component.ts`                                                              | an app's `Html.component`                             | `+rule/component-files/component-files.md`       |
| `*.update.ts`, `*.view.ts`, `*.command.ts`, `*.subscription.ts`, `*.route.ts` | the parts of an `@effect/ui` component                | `+rule/component-parts/component-parts.md`       |
| `*.make.ts`                                                                   | a module's interface: exports `make`                  | `+rule/make-files/make-files.md`                 |
| `*.dsl.ts`                                                                    | builders for a small language: `CollectionExpression` | `+rule/dsl-files/dsl-files.md`                   |
| `*.table.ts`                                                                  | an effect-qb table                                    | `+rule/table-files/table-files.md`               |
| `*.shape.ts`                                                                  | shape contracts: name, params, row, key               | `+rule/shape-files/shape-files.md`               |
| `*.shape-source.ts`                                                           | a server's source for a shape contract                | `+rule/shape-source-files/shape-source-files.md` |
| `*.http-api.ts`                                                               | HttpApi groups and the app's API                      | `+rule/http-api-files/http-api-files.md`         |
| `*.service.ts`                                                                | a `Context.Service` and its layer: effects run here   | `+rule/service-files/service-files.md`           |
| `*.schema.ts`                                                                 | Schemas, Schema classes and their types               | `+rule/schema-files/schema-files.md`             |
| `*.constant.ts`                                                               | plain values and their types                          | `+rule/constant-files/constant-files.md`         |
| `*.pure.ts`                                                                   | pure getters and composers                            | `+rule/pure-files/pure-files.md`                 |
| `*.pure.map.ts`                                                               | pure mappers, `mapXToY`                               | `+rule/pure-files/pure-files.md`                 |
| `*.pure.predicate.ts`                                                         | pure predicates, `is…`, `has…`, `should…`             | `+rule/pure-files/pure-files.md`                 |
| `*.pure.test.ts`, `*.pure.map.test.ts`, `*.pure.predicate.test.ts`            | the test for the pure file next to it                 | `+rule/test-files/test-files.md`                 |
| `*.build.ts`                                                                  | tooling scripts (the lint plugin)                     | `+rule/build-files/build-files.md`               |
| `*.d.ts`                                                                      | type declarations                                     |                                                  |
| `test/*.test.ts`, `test/*.test-d.ts`, `test/**/*.fixture.ts`                  | tests and their inputs                                | `+rule/test-files/test-files.md`                 |
| `main.ts`                                                                     | an app's entry (`apps/*` only)                        |                                                  |

`src/platform/ui/` is owned by weft: `weft add` and `weft theme` write it, with weft's own file names,
so lint, format and these rules skip it. Change a component there, or run `weft add --overwrite`. The same goes
for `*.generated.ts`, written by a tool (reylo's `reylo generate typescript`): regenerate it, never edit it.

Also:

- **no barrels.** No `index.ts`, and no `export … from "…"`. Packages list each module in
  `package.json` `exports`.
- **kebab-case.** Every folder and file name is lowercase words joined by `-`:
  `feature/query-collection/query-collection.make.ts`, `platform/durable-stream/durable-stream.schema.ts`.
  So is every package export: `@warp/client/durable-stream-collection`, `@warp/schema/collection-expression-schema`
  (checked by `tools/lint/test/package-exports.test.ts`).

## Rule folders

A rule lives in `+rule/<rule>/` next to the code it covers, as up to three files:

- `<rule>.md`: the contract, for people and agents. Its ✅/❌ examples are the rule tests.
- `<rule>.yml`: shape checks (ast-grep).
- `<rule>.lint.ts`: checks that need code (oxlint, via effect-oxlint).

A rule covers files of its kind in the folder that holds `+rule/`, and below.

## ✅

```ts good path=packages/__rules__/src/sizes.constant.ts
export const sizes = ["sm", "md"] as const
```

## ❌ unknown kind → allowed-file-kinds/known-kind

```ts bad path=packages/__rules__/src/helpers.ts
export const double = (n: number) => n * 2
```

## ❌ not kebab-case → allowed-file-kinds/kebab-case

```ts bad path=packages/__rules__/src/QueryCollection.make.ts
export const make = () => 1
```

## ❌ barrel → allowed-file-kinds/known-kind

```ts bad path=packages/__rules__/src/index.ts
export const all = 1
```

## ❌ re-export → allowed-file-kinds/no-reexports

```ts bad path=packages/__rules__/src/re.pure.ts
export { make } from "./shape.make.ts"
```
