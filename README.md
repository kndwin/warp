# Warp: proof of concept

An Effect-native sync engine. The server defines tables and shapes, clients hold collections, and the UI reads a local
cache. This repo is the smallest build that proves the core ideas from the design doc end to end, on `effect@4.1.7`.

## Develop

Scripts run on Bun, which is installed as a dev dependency. Tests need Postgres; set `WARP_PG_URL` (default
`postgres://warp@localhost:5433/warp_test`).

```bash
pnpm install
pnpm run ci   # format, lint, typecheck, test and rule tests
```

- Conventions are `+rule/<rule>/` folders whose docs run as tests (`pnpm test:rules`), copied from
  [weft](https://github.com/kndwin/weft) and adapted for warp. Start at `+rule/allowed-file-kinds/allowed-file-kinds.md`.
- Commits and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/), checked by a pre-push hook
  and in CI.
- Use `pnpm run ci`, not `pnpm ci`: pnpm 10 reserves `ci` as a built-in command.

## Run the example

The server needs Postgres (`DATABASE_URL`, default `postgres://warp@localhost:5433/warp`). It migrates, seeds a
`demo` org, and starts a durable-streams server on `:4437` next to the API on `:3000`. The client's Vite dev server
proxies `/api` and `/streams` to them, so the browser talks to one origin.

```bash
pnpm --filter @warp/example-todo-server dev
pnpm --filter @warp/example-todo-client dev   # http://localhost:5173
```

The client is an [effect-ui](https://github.com/Effect-TS/ui) app styled with [weft](https://github.com/kndwin/weft)
v0.0.14. `weft add` and `weft theme` wrote `client/src/platform/ui/` (components and the `brand` theme); that folder is
weft's, so lint and format skip it. The todo list follows weft's component parts: `todo-list.{schema,define,update,
view,command,subscription,component}.ts`. Its subscription streams a `LiveQuery`, and its commands (`InsertTodoCommand`,
`UpdateTodoCommand`, `DeleteTodoCommand`) are `Command.Service`s that call `insert`, `update` and `delete` on `TodosCollection`.
Each collection is itself a service, declared in a `*.collection.ts` with `DurableStreamCollection.Service` or
`QueryCollection.Service` and opened by its layer, so there's no hand-written sync service in between. Both
collections persist to OPFS, so a reload with the server down still shows the last synced todos and users.

Todo writes go through the app's own HttpApi (`TodosGroup`), so the server can run side effects in the same
transaction. Like TanStack DB's electric collection, the client decides when a write is synced: each of
`TodosCollection`'s handlers sends the request and returns a `SettleStrategy`. The server trims titles on update, so
`onUpdate` settles with `Key()`, which copes with rewrites at the cost of matching any change to the row; insert and
delete settle with `Values()`. The server handlers are plain transactional writes that return no txid; an endpoint
that can return one (`Write.make` in `@warp/server`) lets a handler return `TransactionId({ txid })` instead. The server runs its schema with effect's `Migrator` (`*.migration.ts` per
feature), reads its settings with `Config`, and starts `DurableStreamsServer` from `@warp/server` for development.

`shared` declares only what the client sees. The server keeps its own `UserRecord` model, with the `passwordHash`
column, and maps it to `UserSchema` in the users handlers.

A `Table` is authored once and used on both sides. Each field is a typed column (`TodoTable.title`), so a shape
lists `columns: [TodoTable.id, TodoTable.title, …]` and filters with `where: (p) => Expr.eq(TodoTable.orgId, p.orgId)`;
the table's own facts sit under `TodoTable["~table"]` (name, model, primary key, filterable), so no column name can
clash with them. On the server, `Repository.make(table)` from `@warp/server` is effect's `SqlModel` repository for
that table plus `findAll(where)`, which compiles an `Expr` with the same compiler shapes use: the todo handlers use it
for `TodoTable`, and the users handlers for a server-only `UserTable`. On the client a `Todo` is a row of `TodoShape`, already
filtered to one org.

`weft install` doesn't add `@weft/engine-html-css`, which the Vite plugin needs, so the client lists it itself.

## Packages

| package        | what it is                                                                                 |
| :------------- | :----------------------------------------------------------------------------------------- |
| `@warp/schema` | `Table`, `Shape`, the `Expr` filter language and its two compilers, the sync protocol      |
| `@warp/server` | the outbox trigger, shape logs on durable streams, the mutation endpoint, `Repository`     |
| `@warp/client` | `DurableStreamCollection`, `QueryCollection`, optimistic writes, `LiveQuery` (client join) |
| `apps/todo`    | the example: todos over a durable stream, users from an HttpApi, joined on the client      |

## What it proves

| Idea                                                                                               | Where                                                           | Proven by                                                    |
| :------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- | :----------------------------------------------------------- |
| `Model.Class` is the one table definition (database, wire and mutation variants)                   | `@warp/schema/table`, `apps/todo/.../domain.schema.ts`          | e2e                                                          |
| One `Expr` AST, compiled to an `effect/sql` Fragment and to an in-memory predicate                 | `expr.dsl.ts`, `expr.pure.map.ts`                               | `expr-agreement.test.ts`: Postgres == SQLite == predicate    |
| `Statement` reused as the SQL target (identifiers, params, `sql.and/or/in`, dialects), not the AST | `mapExprToFragment`                                             | same                                                         |
| Outbox via trigger, so mutation handlers use plain `SqlModel` repositories                         | `outbox.service.ts`, `mutations.service.ts`                     | e2e: writes through the repo and through plain SQL both sync |
| Shape logs on real durable streams, snapshot at a known outbox position, move-in / move-out        | `shapes.service.ts`, `getMove` in `shapes.pure.ts`              | e2e                                                          |
| Durable-stream reads as an Effect `Stream` (`Stream.paginate` over offsets, long-poll tail)        | `durable-stream.make.ts`                                        | e2e                                                          |
| Two collection types behind one interface                                                          | `durable-stream-collection.make.ts`, `query-collection.make.ts` | e2e                                                          |
| Optimistic writes: txid settling (stream), response settling (query), rollback on rejection        | `collection.make.ts`                                            | e2e                                                          |
| Client-side join across both collection types, with the same Expr compiler                         | `live-query.make.ts`, `open-todos.make.ts`                      | e2e: a rename through the HttpApi shows in the joined list   |

## How it works

The no-comments rule keeps these notes here rather than in the code.

- **Change capture.** A trigger writes `{txid, table, op, old, new}` for every row change into `warp_changes`, in the
  same transaction as the write. It captures the old row atomically, so move-in/move-out is correct, and it captures
  writes made outside Warp too.
- **Commit order.** One advisory lock (`outboxLockId`) serializes tracked writes from their first change until commit,
  so `warp_changes.id` order is commit order. A new shape takes its snapshot under the same lock, so no write lands
  between reading the outbox position and reading the rows. The lock caps write throughput; a WAL source replaces it
  later.
- **Fan-out.** Shape creation and fan-out share a semaphore, so a new shape's position can't be skipped by a fan-out
  batch in flight. Each change is tested against each shape on its table: old matches / new matches decides insert,
  update, delete or skip (`getMove`).
- **Settling.** A write applies to a pending layer at once and is dropped once its change is back: the handler
  returns a `SettleStrategy` (`TransactionId`, `Values`, `Key`, `Match`, `Delay` or `None`), and the collection waits
  for it. The waits resolve only after the change is applied to the synced rows, so nothing flickers.
  A change can arrive before the request that caused it returns, so the collection keeps the txids and recent changes
  it has seen; matching strategies only look at changes that arrived after the write started. A query
  collection settles on the handler's response, and drops any fetch that started before a write settled.
- **Resume.** A collection resumes its stream from the last offset it applied, not from `-1`.
- **Persistence.** Give a collection a `CollectionStore` and it saves a snapshot after each applied batch or refetch:
  its synced rows (encoded with the shape's row Schema), the stream URL and the offset. `CollectionStore.layerOpfs`
  writes one JSON file per collection to the origin private file system with `createWritable`, which swaps the file
  in on close, so rows and offset never disagree; a Web Lock per file orders writes from several tabs. On start a
  collection loads its snapshot before touching the network and reports `cached`, then resolves its shape in a loop
  that retries while offline. If the stream URL still matches it resumes from the saved offset; if not, it reads the
  new stream from the start and replaces what it had. Stream paths carry a per-server epoch, so a server whose
  streams didn't survive a restart hands out new URLs instead of offsets that no longer mean anything.

## Drift the property test catches

Each of these was checked by breaking it on purpose and watching the test fail:

- **Text ordering:** JS `<` compares UTF-16 code units, but Postgres `COLLATE "C"` and SQLite `BINARY` compare bytes.
  `getComparison` compares by code point.
- **`NOT IN` with a null in the list** is never true in SQL, and naive JS gets it wrong.
- **SQLite `LIKE` is case-insensitive**, so `startsWith` compiles to `substr(...) = ?` on SQLite and `LIKE 'x%'` on
  Postgres.
- **SQLite can't bind JS booleans.** The compiler emits `1` / `0` for SQLite.

## Decisions worth keeping

- **Filterable columns are JSON primitives** (string, number, boolean, null), and text columns used in filters use
  `COLLATE "C"`. Timestamps and locale collation would need their own predicate semantics.
- **Postgres column names match Model field names** (`"orgId"`), so `to_jsonb(row)` is already in Model shape, for
  snapshots and outbox rows alike.
- **Primary keys are plain fields in every variant**, generated on the client, so an optimistic insert has a key before
  the server sees it.

## Not in this proof

- **Offline writes.** Writes made offline fail and roll back; there is no persisted pending-write queue yet.
- **Tabs.** Each tab syncs on its own. There's no leader election, and the OPFS store runs on the main thread
  (`createWritable`) rather than in a worker with sync access handles.
- **Security and scale:** policies and auth, compaction and generations, `must-refetch`, and shape GC.
- **Effect UI and multi-tab.** `LiveQuery` exposes a `Stream`, so it maps onto `Subscription.make`; no adapter yet, and
  no leader election.
- **Write batching and incremental live queries.** Mutations go one per request, and live queries recompute in full.
