# rule: collection files

A `*.collection.ts` file **defines a collection**: where its rows come from and how writes reach the server. It
is data, so it can be imported by any feature that reads those rows
(`+rule/feature-folders/feature-folders.md`).

```ts
export const TodosCollection = DurableStreamCollection.makeDefinition({ shape: TodoShape })
export type Todo = Shape.Row<typeof TodoShape>
```

- Every export is a definition named `…Collection`, made with `DurableStreamCollection.makeDefinition` or
  `QueryCollection.makeDefinition`, plus the types that go with it.
- It only describes the collection. Opening one (`DurableStreamCollection.make(TodosCollection, params)`) happens
  in a `*.service.ts`, which owns its scope.
- It is a data module, so `+rule/pure-files/pure-files.md` applies.

## ✅

```ts good
import * as QueryCollection from "@warp/client/QueryCollection"

export const TagsCollection = QueryCollection.makeDefinition({
  getKey: (tag: string) => tag,
  fetch: () => null as never
})
```

## ❌ a definition without the suffix → function-names/prefix

```ts bad
import * as QueryCollection from "@warp/client/QueryCollection"

export const tags = QueryCollection.makeDefinition({ getKey: (tag: string) => tag, fetch: () => null as never })
```
