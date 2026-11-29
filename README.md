# Warp: proof of concept

An Effect-native sync engine. The server defines tables and shapes, clients
hold collections, and the UI reads a local cache. This repo is the smallest
build that proves the core ideas from the design doc end to end, on
`effect@4.1.7`.

```bash
pnpm install
pnpm check   # tsc
pnpm test    # needs Postgres; set WARP_PG_URL (default postgres://warp@localhost:5433/warp_test)
```

## What it proves

| Idea | Where | Proven by |
|---|---|---|
| `Model.Class` is the one table definition (db, wire and mutation variants) | `src/schema/Table.ts`, `examples/todo/domain.ts` | e2e |
| One `Expr` AST, compiled to an `effect/sql` Fragment *and* to an in-memory predicate | `src/schema/Expr.ts` | `test/expr.test.ts`: 500 random expressions, Postgres == SQLite == `toPredicate` |
| `Statement` reused as the SQL target (identifiers, params, `sql.and/or/in`, dialects), not as the AST | `Expr.toFragment` | same |
| Outbox via trigger, so handlers use plain `SqlModel` repositories | `src/server/Outbox.ts`, `src/server/Mutations.ts` | e2e: writes via the repo, and via raw SQL, both sync |
| Shape logs on real durable streams (`@durable-streams/server`), snapshot at a known outbox position, move-in / move-out | `src/server/Shapes.ts` | e2e: external insert arrives, moved row is deleted |
| Identical shapes share one stream | `Shape.instantiate` | e2e |
| Durable-stream reads as an Effect `Stream` (`Stream.paginate` over offsets, long-poll tail) | `src/client/DurableStream.ts` | e2e |
| Two collection types behind one interface: `DurableStreamCollection` and `QueryCollection` (any HttpApi endpoint) | `src/client/*Collection.ts` | e2e |
| Optimistic writes: txid settling (stream) and response settling (query), rollback on rejection | `src/client/Collection.ts` | e2e: visible before the server answers, rolled back on a CHECK violation |
| Client-side join across both collection types, using the same Expr compiler | `src/client/LiveQuery.ts`, `examples/todo/client.ts` | e2e: rename via HttpApi shows up in the joined todo list |

## Drift the property test catches

Each of these was checked by breaking it on purpose and watching the test fail:

- **Text ordering:** JS `<` compares UTF-16 code units, but Postgres `COLLATE "C"` and SQLite `BINARY` compare bytes. `toPredicate` compares by code point.
- **`NOT IN` with a null in the list** is never true in SQL, and naive JS gets it wrong.
- **SQLite `LIKE` is case-insensitive**, so `startsWith` compiles to `substr(...) = ?` on SQLite and `LIKE 'x%'` on Postgres.
- **SQLite can't bind JS booleans.** The compiler emits `1` / `0` for SQLite. The test found this one.

## Decisions worth keeping

- **Filterable columns are JSON primitives** (string, number, boolean, null), and text columns used in filters use `COLLATE "C"`. Timestamps and locale collation would need their own predicate semantics.
- **Postgres column names match Model field names** (`"orgId"`), so `to_jsonb(row)` is already in Model shape. This holds for snapshots and outbox rows alike.
- **Primary keys are plain fields in every variant**, generated on the client, so an optimistic insert has a key before the server sees it.
- **A txid can arrive on the stream before the POST that caused it returns.** The collection remembers the txids it has seen, so that write still settles.

## Not in this proof

- **Persistence.** There is no OPFS or IndexedDB yet; rows live in memory, but the collection already resumes from its last applied offset.
- **Security and scale:** policies and auth, compaction and generations, `must-refetch`, and shape GC.
- **Effect UI and the leader tab.** No effect-ui adapter yet. `LiveQuery` exposes a `Stream`, so it maps straight onto `Subscription.make`. There is also no multi-tab leader election.
- **Outbox throughput.** Tracked writes are serialized by one advisory lock, which keeps id order equal to commit order but caps write throughput. A WAL source replaces it later.
- **Write batching and live-query efficiency.** Mutations go one per request instead of being batched per microtask. Live queries recompute in full, with no incremental evaluation.

## Layout

```
src/schema   Expr, Table, Shape, Protocol      shared by server and client
src/server   Outbox, Shapes, Mutations, WarpServer
src/client   DurableStream, Collection, DurableStreamCollection, QueryCollection, LiveQuery, WarpClient
examples/todo  domain, server, client         todos (durable stream) + users (HttpApi)
test         expr.test.ts, e2e.test.ts
```
