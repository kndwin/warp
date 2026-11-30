# rule: collection files

A `*.collection.ts` file **declares a collection as a service**: where its rows come from, how writes reach the
server, and the layer that opens it. Code that reads or writes the collection asks for the service, the same way a
component asks for a `Command.Service`.

```ts
export class TodosCollection extends DurableStreamCollection.Service<TodosCollection>()("example-todo/Todos", {
  shape: TodoShape
}) {}

// TodosCollection.layer({ orgId }) opens it; `yield* TodosCollection` is the open collection:
// insert, update, delete, get, rows, status, and the params it was opened with.
```

- Exports are collection services, made with `DurableStreamCollection.Service` or `QueryCollection.Service`, and
  nothing else: no row types (`no-type-exports`). Code that needs a row writes `Shape.Row<typeof TodoShape>`. A plain definition (`makeDefinition`) is named `…Collection` too.
- Both kinds take the same options, so they read alike:

  | option                             | `QueryCollection`         | `DurableStreamCollection`                        |
  | :--------------------------------- | :------------------------ | :----------------------------------------------- |
  | where rows come from               | `fetch(params)`, `getKey` | `shape` (its params and primary key)             |
  | `persist`                          | `{ key(params), row }`    | `{ key(params) }`; the row Schema is the shape's |
  | `onInsert`, `onUpdate`, `onDelete` | return the saved row      | return a `SettleStrategy`; default: `/mutations` |
  | freshness                          | `refetchInterval`         | live; `settleTimeout` bounds a write's wait      |

- A durable-stream write is synced when the change it produced comes back on the stream. Each handler returns a
  `SettleStrategy` (`@warp/client/settle-strategy`) saying how to tell, and the collection waits for it before dropping
  the write's pending value. `settleTimeout` (default 15 seconds) fails a wait that doesn't finish:
  - `TransactionId({ txid })`: the change from that transaction. Exact; needs an endpoint that returns its txid.
  - `Values()`: the same key, and for an update every patched field (`Equal.equals`). Someone else's write can't
    settle it early, but it never settles if the server rewrites a value (trims a title, stamps `updatedAt`).
  - `Key()`: any change to the key after the write started, including a `Delete` when the write moved the row out of
    the shape. Use it when the server rewrites values.
  - `Match({ match: (change, mutation) => … })`: your own predicate.
  - `Delay({ duration })`: assume it synced after `duration`. The row can flicker back if the change arrives later.
  - `None()`: settled once the handler returns. The row shows its synced value until the change arrives.
  - Without a handler, the collection sends Warp's `/mutations` and waits on its `TransactionId`.
- There is no hand-written service around a collection: commands and subscriptions `yield*` the collection and call
  `insert`, `update` and `delete` on it, and a `*.live-query.ts` joins open collections.
- Any feature may import another feature's `*.collection.ts` (`+rule/feature-folders/feature-folders.md`).
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring the class opens nothing; providing its
  layer does.

## ✅

```ts good
import * as QueryCollection from "@warp/client/query-collection"

export class TagsCollection extends QueryCollection.Service<TagsCollection>()("rules/Tags", {
  getKey: (tag: string) => tag,
  fetch: () => null as never
}) {}
```

## ❌ a definition without the suffix → function-names/prefix

```ts bad
import * as QueryCollection from "@warp/client/query-collection"

export const tags = QueryCollection.makeDefinition({ getKey: (tag: string) => tag, fetch: () => null as never })
```

## ❌ a row type → collection-files/no-type-exports

```ts bad
import * as QueryCollection from "@warp/client/query-collection"

export class TagsCollection extends QueryCollection.Service<TagsCollection>()("rules/Tags", {
  getKey: (tag: string) => tag,
  fetch: () => null as never
}) {}
export type Tag = string
```
