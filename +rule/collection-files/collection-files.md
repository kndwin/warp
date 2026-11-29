# rule: collection files

A `*.collection.ts` file **declares a collection as a service**: where its rows come from, how writes reach the
server, and the layer that opens it. Code that reads or writes the collection asks for the service, the same way a
component asks for a `Command.Service`.

```ts
export class TodosCollection extends DurableStreamCollection.Service<TodosCollection>()("example-todo/Todos", {
  shape: TodoShape
}) {}
export type Todo = Shape.Row<typeof TodoShape>

// TodosCollection.layer({ orgId }) opens it; `yield* TodosCollection` is the open collection:
// insert, update, delete, get, rows, status, and the params it was opened with.
```

- Exports are collection services, made with `DurableStreamCollection.Service` or `QueryCollection.Service`, plus
  the types that go with them. A plain definition (`makeDefinition`) is named `…Collection` too.
- There is no hand-written service around a collection: commands and subscriptions `yield*` the collection and call
  `insert`, `update` and `delete` on it, and a `*.live-query.ts` joins open collections.
- Any feature may import another feature's `*.collection.ts` (`+rule/feature-folders/feature-folders.md`).
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring the class opens nothing; providing its
  layer does.

## ✅

```ts good
import * as QueryCollection from "@warp/client/QueryCollection"

export class TagsCollection extends QueryCollection.Service<TagsCollection>()("rules/Tags", {
  getKey: (tag: string) => tag,
  fetch: () => null as never
}) {}
```

## ❌ a definition without the suffix → function-names/prefix

```ts bad
import * as QueryCollection from "@warp/client/QueryCollection"

export const tags = QueryCollection.makeDefinition({ getKey: (tag: string) => tag, fetch: () => null as never })
```
