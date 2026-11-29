# rule: types from Schemas

A data shape is declared once, as a Schema, and its type is derived from it:

```ts
export const Page = Schema.Struct({ id: Schema.String, title: Schema.String })
export type Page = typeof Page.Type
```

So in `src/` and `test/` of every package and app, outside `*.schema.ts`, there are no plain
`interface X { … }` or `type X = { … }` object shapes. Declare the Schema in a `*.schema.ts`
(`+rule/schema-files/schema-files.md`) and import its type.

Some types are not data and can't be Schemas. These stay plain types:

- generic types: `Table<Name, M, PK>`, `Shape<Name, T, P, C>`, `Col<A>`
- types with functions or methods: `Collection<Row>` (`insert`, `update`, `delete`)
- type-level helpers: computed keys, indexed access, conditional and mapped types, and instances of
  other generic types (`Meta<P, K>`, `Variant<any, any>`)
- interfaces that `extends` another type (`QueryCollection<Row> extends Collection<Row>`)
- recursive shapes, which are declared next to their Schema in the `*.schema.ts`

Unions of literals are Schemas too (`Schema.Literals([...])`); the rule doesn't check them, but the
code follows it.

## ✅

```ts good path=packages/__rules__/src/page.make.ts
import type { Page } from "./page.schema.ts"

export interface Renderable {
  readonly render: (page: Page) => string
}
export interface Box<A> {
  readonly value: A
}
export const make = (page: Page): Box<Page> => ({ value: page })
```

## ❌ a plain data shape → types-from-schema/no-plain-shapes

```ts bad path=packages/__rules__/src/page.constant.ts
export interface Page {
  readonly id: string
  readonly title: string
}
export const home: Page = { id: "home", title: "Home" }
```
