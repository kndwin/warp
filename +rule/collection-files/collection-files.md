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
- Both kinds take the same options, so they read alike:

  | option                             | `QueryCollection`         | `DurableStreamCollection`                        |
  | :--------------------------------- | :------------------------ | :----------------------------------------------- |
  | where rows come from               | `fetch(params)`, `getKey` | `shape` (its params and primary key)             |
  | `persist`                          | `{ key(params), row }`    | `{ key(params) }`; the row Schema is the shape's |
  | `onInsert`, `onUpdate`, `onDelete` | return the saved row      | return `{ txid }`; default: Warp's `/mutations`  |
  | freshness                          | `refetchInterval`         | live; `settleTimeout` bounds a write's wait      |

- A durable-stream write is synced when the change it produced comes back on the stream. By default the collection
  waits for that itself after the handler returns (`awaitMutation`), so a handler is just the request:
  - `settle: { by: "values" }` (the default) matches the key, and for an update every patched field
    (`Equal.equals`). It can't be settled early by someone else's write, but it never settles if the server rewrites
    a value (trims a title, stamps `updatedAt`), and the write fails after `timeout`.
  - `settle: { by: "key" }` matches any change to the key after the write started, including a `Delete` when the
    write moved the row out of the shape. Use it when the server rewrites values.
  - `settle: { match: (change, mutation) => … }` decides it yourself.
  - A handler that calls `sync.awaitTxid`, `sync.awaitMatch` or `sync.awaitMutation({ … })` settles its own write,
    and the default doesn't run.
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
