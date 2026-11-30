# Warp: proof of concept

An Effect-native sync engine. Apps share shape contracts, servers implement them over their own tables, clients hold
collections of shape rows, and the UI reads a local cache. This repo is the smallest build that proves the core ideas from the design doc end to end, on `effect@4.1.7`.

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

## Shapes are contracts

A shape is a contract, declared once in an app's `shared` package (`domain.shape.ts`, next to `domain.http-api.ts`
and `domain.schema.ts`) and used by both sides: a name, a params Schema,
a row Schema and a key. It says nothing about storage.

```ts
export const TodoShape = Shape.make("todos", { params: { orgId: Schema.String }, row: TodoRowSchema, key: "id" })
```

- **Client.** Both collection kinds take a contract. `DurableStreamCollection` follows its durable stream;
  `QueryCollection` reads Warp's snapshot endpoint (`POST /warp/shapes/:name/rows`), or your own `fetch`, and
  refetches. Switching a collection between live and request/response is switching the class.
- **Server.** A `*.shape-source.ts` implements the contract with an adapter, and `ShapeSources.layer([...])` lists them.
  Warp only talks to a `ShapeSource`: its table, `snapshot(params)`, `matches(params, rows)` and optional `writes`.

  | adapter         | package                    | filter                                                                 |
  | :-------------- | :------------------------- | :--------------------------------------------------------------------- |
  | `SqlShape.make` | `@warp/server/sql-shape`   | `where: (row, params) => CollectionExpression…`, typed by the contract |
  |                 |                            | or `whereSql: (sql, params) => sql\`…\``, a raw `Statement` fragment   |
  | `QbShape.make`  | `@warp/server-qb/qb-shape` | `where: (params) => Query.eq(IssueTable.projectId, …)`, over effect-qb |

  `QbShape` also checks at compile time that the contract's row fits the table. Sources from different adapters mix
  in one app; a later adapter (Kysely, a non-SQL source) only has to provide the same four things.

- **Writes** go through the app's own HttpApi or, for a collection with no handlers, through Warp's `/mutations`,
  which is addressed by shape and applied by that source's `writes`.

## Run the examples

Each server needs Postgres (`DATABASE_URL`). It migrates, seeds a `demo` org or workspace, and starts a
durable-streams server next to its API. Each client's Vite dev server proxies `/api` and `/streams`, so the browser
talks to one origin.

```bash
pnpm --filter @warp/example-todo-server dev     # API :3000, streams :4437, DATABASE_URL …/warp
pnpm --filter @warp/example-todo-client dev     # http://localhost:5173
```

```bash
pnpm --filter @warp/example-issues-server dev   # runs effectdb migrate up first; API :3001, streams :4438, DATABASE_URL …/warp_issues
pnpm --filter @warp/example-issues-client dev   # http://localhost:5174
```

The two apps use a different mix of the layers:

| app    | shape    | server source                             | client collection                      | writes                                   |
| :----- | :------- | :---------------------------------------- | :------------------------------------- | :--------------------------------------- |
| todo   | todos    | `SqlShape`, `CollectionExpression` filter | `DurableStreamCollection`              | app HttpApi; settle `Values()` / `Key()` |
| todo   | users    | `SqlShape`, raw `whereSql`                | `QueryCollection`, Warp snapshot       | app HttpApi (`rename`)                   |
| issues | issues   | `QbShape` over an effect-qb table         | `DurableStreamCollection`, no handlers | Warp `/mutations`, settled by txid       |
| issues | projects | `QbShape`                                 | `QueryCollection`, Warp snapshot       | none                                     |
| issues | members  | `SqlShape`, raw `whereSql`                | `QueryCollection`, app HttpApi fetch   | none                                     |

The todo server runs hand-written SQL migrations with effect's `Migrator` (`*.migration.ts` per feature). The issues
app declares its tables in effect-qb (`*.table.ts`) and lets [effect-db](https://github.com/relsunkaev/effect-qb)
manage them: `apps/example-issues/database` runs `effectdb migrate generate` over `../server/src/**/*.table.ts` and
commits the SQL it writes (`migrations/0001_create_tables.sql`), and `effectdb migrate up` applies it. effect-db
doesn't own triggers, so the issues server's own `Migrator` only installs Warp's outbox. effect-db requires effect
4.0 (it imports `effect/Crypto`, which 4.1 moved), so the `database` package pins effect 4.0.0 on its own; it reads
the server's tables, built on 4.1.7, without trouble. Handlers are plain `effect/sql`
(`sql`, `sql.insert`, `sql.update`, `SqlSchema`). The todo server trims titles on update, which is why its `onUpdate`
settles with `Key()`. `users` has a `passwordHash` column and `members` an `email` column that the contracts leave out,
so neither is ever sent: a source's rows are decoded with the contract's row Schema before they go on the wire.

The clients are [effect-ui](https://github.com/Effect-TS/ui) apps styled with [weft](https://github.com/kndwin/weft)
v0.0.14. `weft add` and `weft theme` wrote `client/src/platform/ui/`; that folder is weft's, so lint and format skip
it. Each screen follows weft's component parts (`*.{schema,update,view,command,subscription,component}.ts`), streams a
`CollectionQuery` (a pipe of `from`, `leftJoin`, `orderBy` and `select`) that joins two collections on the client, and calls `insert` and `update` on collection services through
`Command.Service`s. Collections persist to OPFS, so a reload with the server down still shows the last synced rows.
`weft install` doesn't add `@weft/engine-html-css`, which the Vite plugin needs, so each client lists it itself.

## Packages

| package           | what it is                                                                                             |
| :---------------- | :----------------------------------------------------------------------------------------------------- |
| `@warp/schema`    | `Shape` contracts, the `CollectionExpression` filter language and its two compilers, the sync protocol |
| `@warp/server`    | `ShapeSource` and `ShapeSources`, the `SqlShape` adapter, the outbox trigger, shape streams, mutations |
| `@warp/server-qb` | the `QbShape` adapter and `QbSql` (render effect-qb plans for Postgres, run them through `effect/sql`) |
| `@warp/client`    | `DurableStreamCollection`, `QueryCollection`, optimistic writes, `CollectionQuery` (client join)       |
| `apps/example-*`  | the two examples above, each as `shared`, `server` and `client`                                        |

effect-qb 0.24 declares `effect >=4.0 <4.1`; `pnpm-workspace.yaml` allows 4.1, and the examples' tests run on 4.1.7.
It also pins `@effect/platform-node-shared` to 4.0.0 under effect-db's `@effect/platform-node`, which would otherwise
resolve to the workspace's 4.1.7.
It also ships TypeScript sources rather than `.d.ts`, so the packages that import it are type-checked by
`tsconfig.qb.json`, with `exactOptionalPropertyTypes` and the unused-locals checks off; everything else stays on the
strict `tsconfig.json`.

## What it proves

| Idea                                                                                               | Where                                                           | Proven by                                                                  |
| :------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------- | :------------------------------------------------------------------------- |
| A shape is a storage-free contract; one contract serves both collection kinds                      | `shape.make.ts`, both `*.collection.ts` in each app             | e2e in both apps                                                           |
| Server sources behind one seam, from different adapters in one app                                 | `shape-source.make.ts`, `sql-shape.make.ts`, `qb-shape.make.ts` | issues e2e: effect-qb and raw SQL sources side by side                     |
| Fan-out asks the source, so filters keep the database's own semantics                              | `matches` in each adapter, `shapes.service.ts`                  | e2e: move-out of an effect-qb shape, plain-SQL change streamed             |
| One `CollectionExpression` AST, compiled to an `effect/sql` Fragment and to an in-memory predicate | `collection-expression.*`                                       | `collection-expression-agreement.test.ts`: Postgres == SQLite == predicate |
| Outbox via trigger, so handlers use plain `effect/sql`                                             | `outbox.service.ts`                                             | e2e: writes through handlers, `/mutations` and plain SQL all sync          |
| Shape logs on durable streams, snapshot at a known outbox position, move-in / move-out             | `shapes.service.ts`, `getMove`                                  | e2e                                                                        |
| Optimistic writes: settle strategies (stream), response settling (query), rollback on rejection    | `durable-stream-collection.make.ts`, `query-collection.make.ts` | e2e                                                                        |
| Client-side join across both collection types                                                      | `collection-query.dsl.ts`                                       | e2e in both apps                                                           |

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
  batch in flight. For each active shape instance and each batch of changes on its table, Warp hands the changed rows'
  old and new versions to the source's `matches`, which asks Postgres: `SqlShape` and `QbShape` both evaluate the
  shape's filter against a CTE that shadows the table with those rows. Old matches / new matches decides insert,
  update, delete or skip (`getMove`). That's one query per active instance per batch; the filter is never evaluated in
  JS on the server, so collation and `NULL` rules are exactly Postgres's.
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

The server no longer evaluates filters in JS, but `CollectionExpression` still compiles both ways (SQL for `SqlShape`,
a predicate for client live queries), so the property test still guards them. Each of these was checked by breaking it
on purpose and watching the test fail:

- **Text ordering:** JS `<` compares UTF-16 code units, but Postgres `COLLATE "C"` and SQLite `BINARY` compare bytes.
  `getComparison` compares by code point.
- **`NOT IN` with a null in the list** is never true in SQL, and naive JS gets it wrong.
- **SQLite `LIKE` is case-insensitive**, so `startsWith` compiles to `substr(...) = ?` on SQLite and `LIKE 'x%'` on
  Postgres.
- **SQLite can't bind JS booleans.** The compiler emits `1` / `0` for SQLite.

## Decisions worth keeping

- **Row fields are JSON primitives** (string, number, boolean, null). Timestamps would need their own client-side
  predicate semantics.
- **Postgres column names match the contract's field names** (`"orgId"`), so `to_jsonb(row)` is already in row shape,
  for snapshots and outbox rows alike, and `jsonb_populate_record` can rebuild a table row for fan-out.
- **Primary keys are plain fields in every variant**, generated on the client, so an optimistic insert has a key before
  the server sees it.

## Not in this proof

- **Offline writes.** Writes made offline fail and roll back; there is no persisted pending-write queue yet.
- **Tabs.** Each tab syncs on its own. There's no leader election, and the OPFS store runs on the main thread
  (`createWritable`) rather than in a worker with sync access handles.
- **Security and scale:** policies and auth, compaction and generations, `must-refetch`, and shape GC.
- **Effect UI and multi-tab.** `CollectionQuery` exposes a `Stream`, so it maps onto `Subscription.make`; no adapter yet, and
  no leader election.
- **Write batching and incremental live queries.** Mutations go one per request, and live queries recompute in full.
