# rule: collection files

A `*.collection.ts` file **declares a collection as a service**: where its rows come from, how writes reach the
server, and the layer that opens it. Code that reads or writes the collection asks for the service, the same way a
component asks for a `Command.Service`.

```ts
export class IssueCollection extends DurableStreamCollection.Service<IssueCollection>()("issues/Issue", {
  shape: IssueShape
}) {}

export class MemberCollection extends QueryCollection.Service<MemberCollection>()("issues/Member", {
  shape: MemberShape
}) {}

// IssueCollection.layer({ projectId }) opens it; `yield* IssueCollection` is the open collection:
// insert, update, delete, get, rows, status, and the params it was opened with.
```

Both kinds take a **shape contract** (`Shape.make(name, { params, row, key })` from the app's `shared` package):
its params, its row Schema and its key. The contract says nothing about how the server stores the rows; the
contract lives in a `*.shape.ts` (`+rule/shape-files/shape-files.md`) and the server implements it in a
`*.shape-source.ts` (`+rule/shape-source-files/shape-source-files.md`). Changing a collection from live to
request/response is changing `DurableStreamCollection.Service` to `QueryCollection.Service`.

- Exports are collection services, made with `DurableStreamCollection.Service` or `QueryCollection.Service`, and
  nothing else: no row types (`no-type-exports`). Code that needs a row writes `Shape.Row<typeof IssueShape>`. A plain definition (`makeDefinition`)
  is named `…Collection` too.
- Both kinds take the same options, so they read alike:

  | option                             | `QueryCollection`                                     | `DurableStreamCollection`                        |
  | :--------------------------------- | :---------------------------------------------------- | :----------------------------------------------- |
  | `shape`                            | params, row Schema and key                            | the same                                         |
  | where rows come from               | Warp's snapshot endpoint, or your own `fetch(params)` | the shape's durable stream                       |
  | `persist`                          | `{ key(params) }`                                     | `{ key(params) }`                                |
  | `onInsert`, `onUpdate`, `onDelete` | return the saved row                                  | return a `SettleStrategy`; default: `/mutations` |
  | freshness                          | `refetchInterval`                                     | live; `settleTimeout` bounds a write's wait      |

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
  `insert`, `update` and `delete` on it, and a `*.collection-query.ts` joins open collections.
- Any feature may import another feature's `*.collection.ts` (`+rule/feature-folders/feature-folders.md`).
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring the class opens nothing; providing its
  layer does.

## ✅

```ts good
import * as QueryCollection from "@warp/client/query-collection"
import { TagShape } from "@warp/rules-shared/domain"

export class TagsCollection extends QueryCollection.Service<TagsCollection>()("rules/Tags", {
  shape: TagShape
}) {}
```

## ❌ a definition without the suffix → function-names/prefix

```ts bad
import * as QueryCollection from "@warp/client/query-collection"
import { TagShape } from "@warp/rules-shared/domain"

export const tags = QueryCollection.makeDefinition({ shape: TagShape })
```

## ❌ a row type → collection-files/no-type-exports

```ts bad
import * as QueryCollection from "@warp/client/query-collection"
import { TagShape } from "@warp/rules-shared/domain"

export class TagsCollection extends QueryCollection.Service<TagsCollection>()("rules/Tags", {
  shape: TagShape
}) {}
export type Tag = string
```
