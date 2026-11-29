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

- A durable-stream handler decides when its write is synced, as in TanStack DB: it makes the request, then waits
  with the `sync` it's given. `sync.awaitTxid(txid)` waits for a change from that transaction, when the endpoint can
  return one; `sync.awaitMatch((m) => …)` waits for a change it recognises, when it can't. The optimistic row stays
  until the handler's Effect completes, and a wait that times out fails the write and rolls it back. Without a
  handler, the write goes to Warp's `/mutations` and waits for its txid.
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
