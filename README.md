<p align="center">
  <img src="tools/assets/logo.svg" alt="" width="96" height="96" />
</p>

<h1 align="center">Warp</h1>

<p align="center">
  An Effect-native sync engine: shape contracts, any SQL database, a local cache in the client.
  <br />
  <a href="apps/docs"><strong>Docs</strong></a> ·
  <a href="apps/example-issues">Example</a> ·
  <a href="#how-it-works">How it works</a>
</p>

## Proof of concept

An Effect-native sync engine. Apps share shape contracts, servers implement them over their own tables, clients hold
collections of shape rows, and the UI reads a local cache. This repo is the smallest build that proves the core ideas from the design doc end to end, on `effect@4.1.7`.

## Develop

Scripts run on Bun, which is installed as a dev dependency. The e2e tests need Postgres and MySQL 8.0.38 or later
(SQLite runs in memory): set `WARP_PG_URL` (default `postgres://warp@localhost:5433/warp_test`) and `WARP_MYSQL_URL`
(default `mysql://warp:warp@127.0.0.1:3307/warp_test`).

```bash
pnpm install
pnpm run ci   # format, lint, typecheck, test and rule tests
```

- Conventions are `+rule/<rule>/` folders whose docs run as tests (`pnpm test:rules`), copied from
  [weft](https://github.com/kndwin/weft) and adapted for warp. Start at `+rule/allowed-file-kinds/allowed-file-kinds.md`.
- Commits and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/), checked by a pre-push hook
  and in CI.
- Use `pnpm run ci`, not `pnpm ci`: pnpm 10 reserves `ci` as a built-in command.

## Docs

`apps/docs` is the docs site: an [effect-ui](https://github.com/Effect-TS/ui) app styled with weft, with an
introduction, a getting-started guide, the concepts and the example. Its pages are data (`*.constant.ts`, typed by
`platform/content/content.schema.ts`) rendered with weft's code block, step diagram, grid and section components;
`weft add` wrote `src/platform/ui/`. The logo (`tools/assets/logo.svg`) is drawn like weft's, in two
tones of round-capped thread: a >-< funnel, the server's rows pinched down to the one thread a shape lets through to
the client.

```bash
pnpm --filter @warp/docs dev   # http://localhost:5180
```

## Shapes are contracts

A shape is a contract, declared once in an app's `shared` package (`domain.shape.ts`, next to `domain.http-api.ts`
and `domain.schema.ts`) and used by both sides: a name, a params Schema, a row Schema and a key. It says nothing
about storage.

```ts
export const IssueShape = Shape.make("issues", { params: { projectId: Schema.String }, row: IssueRowSchema, key: "id" })
```

- **Client.** Both collection kinds take a contract. `DurableStreamCollection` follows its durable stream;
  `QueryCollection` reads Warp's snapshot endpoint (`POST /warp/shapes/:name/rows`), or your own `fetch`, and
  refetches. Switching a collection between live and request/response is switching the class.
- **Server.** A `*.shape-source.ts` implements the contract with an adapter, and `ShapeSources.layer([...])` lists
  them. Warp only talks to a `ShapeSource`: its table, `snapshot(params)`, `matches(params, rows)` and optional
  `writes`.

  | adapter           | package                          | filter                                                                 |
  | :---------------- | :------------------------------- | :--------------------------------------------------------------------- |
  | `SqlShape.make`   | `@warp/server/sql-shape`         | `where: (row, params) => CollectionExpression…`, typed by the contract |
  |                   |                                  | or `whereSql: (sql, params) => sql\`…\``, a raw `Statement` fragment   |
  | `QbShape.make`    | `@warp/server-qb/qb-shape`       | `where: (params) => Query.eq(IssueTable.projectId, …)`, over effect-qb |
  | `ReyloShape.make` | `@warp/server-reylo/reylo-shape` | a `.sql` file typed by [reylo](https://reylo.dev): `issuesByProject`   |

  `QbShape` checks at compile time that the contract's row fits the table; `ReyloShape` checks that the query's
  params and rows fit the contract, from the types reylo infers against a live database. Sources from different
  adapters mix in one app; another adapter only has to provide the same four things.

- **Writes** go through the app's own HttpApi or, for a write with no handler, through Warp's `/mutations`, which is
  addressed by shape and applied by that source's `writes`.

## The example: one issue tracker, two clients, three servers

```
apps/example-issues/
  shared/               the contract: domain.schema.ts, domain.shape.ts, domain.http-api.ts
  collections/          the client side without a UI: collection services, the HttpApi client, the board's
                        CollectionQuery; its test suite runs against every server
  client-effect-ui/     the board in effect-ui, styled with weft
  client-effect-react/  the same board in React, through @effect/atom-react
  server-sql/           effect/sql on SQLite
  server-qb/            effect-qb on Postgres, with database/ (effect-db, pinned to effect 4.0)
  server-reylo/         reylo on MySQL
```

Both clients use the same `collections` package and differ only in their view layer; any client works with any
server. The suite in `collections/test/issues.test.ts` runs unchanged against all three servers (over
`servers.fixture.ts`).

| server         | shape sources                                                                      | tables and migrations                                                                   | handlers (`issues.update`, `members.list`, `members.rename`) |
| :------------- | :--------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| `server-sql`   | `SqlShape`: `CollectionExpression` for issues and projects, `whereSql` for members | hand-written `*.migration.ts`, run by effect's `Migrator`                               | `sql`, `sql.update`, `SqlSchema`                             |
| `server-qb`    | `QbShape` for issues and projects, `SqlShape` `whereSql` for members               | effect-qb `*.table.ts`; effect-db generates and applies `server-qb/database/migrations` | effect-qb plans run through `QbSql`                          |
| `server-reylo` | `ReyloShape` over `.sql` files for all three                                       | `reylo/schema.sql`; reylo writes, locks and deploys `reylo/migrations`                  | reylo `.sql` queries run through `ReyloSql`                  |

Each server picks a database by providing a `ChangeFeed` layer, the part of Warp that captures changes:

| server         | database | change feed           |
| :------------- | :------- | :-------------------- |
| `server-sql`   | SQLite   | `ChangeFeed.sqlite`   |
| `server-qb`    | Postgres | `ChangeFeed.postgres` |
| `server-reylo` | MySQL    | `ChangeFeed.mysql`    |

```ts
export const Feed = ChangeFeed.sqlite

WarpServer.makeMigration().pipe(Effect.provide([Shapes, Feed]))
HttpApiBuilder.layer(AppApi).pipe(
  Layer.provide([IssueApi.make(), WarpServer.make(AppApi, config)]),
  Layer.provide([Shapes, Feed])
)
```

Each server's own `Migrator` installs the feed's triggers, which neither effect-db nor reylo manages. `SqlShape`
works on all three databases, `ReyloShape` on Postgres and MySQL, and `QbShape` on Postgres.

The client mixes the collection kinds over the three contracts:

| shape    | client collection                                    | writes                                                                                                                                           |
| :------- | :--------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| issues   | `DurableStreamCollection`                            | update through the app's HttpApi (the server trims titles), settled with `Key()`; insert and delete through Warp's `/mutations`, settled by txid |
| projects | `QueryCollection`, Warp's snapshot endpoint          | none                                                                                                                                             |
| members  | `QueryCollection`, `fetch` through the app's HttpApi | rename through the app's HttpApi                                                                                                                 |

`members` has an `email` column the contract leaves out, so it is never sent: a source's rows are decoded with the
contract's row Schema before they go on the wire.

```bash
pnpm --filter @warp/example-issues-server-sql dev     # API :3000, streams :4437, DATABASE_FILE warp-issues.db
pnpm --filter @warp/example-issues-server-qb dev      # effectdb migrate up first; API :3001, streams :4438, …/warp_issues_qb
pnpm --filter @warp/example-issues-server-reylo dev   # reylo migrate deploy first; API :3002, streams :4439, MySQL …:3307/warp_issues_reylo
pnpm --filter @warp/example-issues-client-effect-ui dev      # http://localhost:5173, proxied to :3000 / :4437
pnpm --filter @warp/example-issues-client-effect-react dev   # http://localhost:5175, proxied to :3000 / :4437
```

Servers hand out stream URLs relative to their `/streams` proxy path, which the client resolves against its Warp
base URL, so one server serves both clients. Point a client at another server with `WARP_API_URL` and `WARP_STREAMS_URL` (for example
`WARP_API_URL=http://127.0.0.1:3002 WARP_STREAMS_URL=http://127.0.0.1:4439`).

**effect-db.** `apps/example-issues/server-qb/database` runs `effectdb migrate generate` over `../src/**/*.table.ts` and
commits the SQL it writes; `effectdb migrate up` applies it. effect-db 0.24 requires effect 4.0 (it imports
`effect/Crypto`, which 4.1 moved), so that package pins effect 4.0.0 on its own, and `pnpm-workspace.yaml` pins
`@effect/platform-node-shared` to 4.0.0 under it; it reads the server's tables, built on 4.1.7, without trouble.

**reylo.** `server-reylo/reylo/schema.sql` is the schema; `reylo migrate new` writes the migration, `reylo migrate
dev` applies and locks it, and `reylo migrate deploy` applies it elsewhere (the server's `predev`, and the tests).
Queries are `.sql` files next to their feature; `pnpm --filter @warp/example-issues-server-reylo generate` runs `reylo
generate typescript` into `src/platform/query/query.generated.ts`, typed against a dev database. reylo queries
implement Standard Query (`text`, `encode`, `output`), so `ReyloSql` runs them through `effect/sql`, inside Warp's
transactions, rather than through a second driver. On MySQL, rows come back through reylo's own decoder (`decode`, over
value rows), which turns `TINYINT(1)` into booleans. MySQL has no `RETURNING`, so a write is followed by a select, and
a boolean parameter is passed as `0`/`1` (`::nullable(int)`). For fan-out, `ReyloShape` prepends a CTE named after the
table that holds the changed rows (`jsonb_populate_recordset` on Postgres, `JSON_TABLE` on MySQL), so the query's own
text decides which match; a CTE rather than a temporary table, since the driver reuses prepared statements and
Postgres doesn't replan one when a temporary table starts shadowing a name.
reylo declares Node 24; its CLI and runtime work here on Node 22.

**The effect-ui client** is an [effect-ui](https://github.com/Effect-TS/ui) app styled with
[weft](https://github.com/kndwin/weft) v0.0.14. `weft add` and `weft theme` wrote `client-effect-ui/src/platform/ui/`;
that folder is weft's, so lint and format skip it, as they skip `*.generated.ts`. The board follows weft's component
parts (`*.{schema,update,view,command,subscription,component}.ts`): its subscriptions stream the shared
`IssueItemsCollectionQuery` and `ProjectNameCollectionQuery`, and its commands call `insert` and `update` on the
collection services through `Command.Service`s. `weft install` doesn't add `@weft/engine-html-css`, which the Vite
plugin needs, so the client lists it itself.

**The React client** reads the same queries through effect Atoms (`effect/reactivity`) and
[`@effect/atom-react`](https://www.npmjs.com/package/@effect/atom-react):

```ts
export const AppRuntimeAtom = Atom.runtime(Collections)
export const IssueItemsAtom = AppRuntimeAtom.atom(Stream.unwrap(…IssueItemsCollectionQuery({ issues, members })…))
export const InsertIssueAtom = AppRuntimeAtom.fn((title: string) => …issues.insert(…))
```

```tsx
const items = useAtomValue(IssueItemsAtom)
const [inserted, insert] = useAtom(InsertIssueAtom)
```

Atoms live in `*.atom.ts` and components in `*.component.tsx`, each with its rule; the repo-wide rules (no comments,
no ternaries, braces, types from Schemas) apply to `.tsx` too. Both clients persist their collections to OPFS, so a
reload with the server down still shows the last synced rows.

## Packages

| package               | what it is                                                                                                                 |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `@warp/schema`        | `Shape` contracts, the `CollectionExpression` filter language and its two compilers, the sync protocol                     |
| `@warp/server`        | `ShapeSource` and `ShapeSources`, the `SqlShape` adapter, change feeds (Postgres, MySQL, SQLite), shape streams, mutations |
| `@warp/server-qb`     | the `QbShape` adapter and `QbSql` (render effect-qb plans for Postgres, run them through `effect/sql`)                     |
| `@warp/server-reylo`  | the `ReyloShape` adapter and `ReyloSql` (run any Standard Query, such as a reylo `.sql` import, through `effect/sql`)      |
| `@warp/client`        | `DurableStreamCollection`, `QueryCollection`, optimistic writes, `CollectionQuery` (client join)                           |
| `apps/example-issues` | the example above: `shared`, `collections`, two clients and three servers                                                  |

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
| Change feed via triggers, on Postgres, MySQL or SQLite, so handlers use plain `effect/sql`         | `change-feed.service.ts`                                        | e2e on all three databases: handlers, `/mutations` and plain SQL all sync  |
| Shape logs on durable streams, snapshot at a known outbox position, move-in / move-out             | `shapes.service.ts`, `getMove`                                  | e2e                                                                        |
| Optimistic writes: settle strategies (stream), response settling (query), rollback on rejection    | `durable-stream-collection.make.ts`, `query-collection.make.ts` | e2e                                                                        |
| Client-side join across both collection types                                                      | `collection-query.dsl.ts`                                       | e2e in both apps                                                           |

## How it works

The no-comments rule keeps these notes here rather than in the code.

- **Change capture.** A `ChangeFeed` (`change-feed.service.ts`) installs triggers that write
  `{txid, table, op, old, new}` for every row change into `warp_changes`, in the same transaction as the write. They
  capture the old row atomically, so move-in/move-out is correct, and they capture writes made outside Warp too. The
  feed also takes snapshots at a known position (`snapshot`) and wraps `/mutations` writes to return a txid (`write`).
  Reads never split a transaction across pages.
- **Postgres** (`ChangeFeed.postgres`): one advisory lock serializes tracked writes from their first change until
  commit, so `warp_changes.id` order is commit order. A new shape takes its snapshot under the same lock, so no write
  lands between reading the position and reading the rows. The txid is `pg_current_xact_id()`. The lock caps write
  throughput; a WAL feed replaces it later.
- **SQLite** (`ChangeFeed.sqlite`): SQLite has one writer, so id order is commit order without a lock. Triggers are
  generated per table from its columns (`json_object(...)`). SQLite has no transaction id, so Warp stamps one: a
  `/mutations` write bumps a counter in `warp_tx` and the triggers copy it; changes made outside Warp carry no txid.
  Booleans are stored as `0`/`1` and read back as booleans from columns declared `boolean`.
- **MySQL** (`ChangeFeed.mysql`): MySQL runs writers concurrently, so every trigger first updates the `warp_tx` row,
  holding its row lock until commit: tracked writes commit one at a time and `warp_changes.id` order is commit order.
  A snapshot reads the position and the rows in one `REPEATABLE READ` transaction, so they agree without a lock.
  Like SQLite, MySQL has no transaction id SQL can read, so `/mutations` writes stamp one through `warp_tx`. Triggers
  build rows with `JSON_OBJECT(...)`; `TINYINT(1)` columns read back as booleans. Trigger DDL runs unprepared, since
  MySQL can't prepare it.
- **Fan-out.** Shape creation and fan-out share a semaphore, so a new shape's position can't be skipped by a fan-out
  batch in flight. For each active shape instance and each batch of changes on its table, Warp hands the changed rows'
  old and new versions to the source's `matches`, which asks the database: every adapter evaluates the shape's filter
  against a CTE that shadows the table with those rows (`jsonb_populate_record` on Postgres, `JSON_TABLE` on MySQL, `json_each` on SQLite). Old matches / new matches decides insert,
  update, delete or skip (`getMove`). That's one query per active instance per batch; the filter is never evaluated in
  JS on the server, so collation and `NULL` rules are exactly the database's.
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
- **Security and scale:** policies and auth, compaction and generations, and shape GC. A shape whose fan-out fails is retired with `must-refetch`, and its clients re-resolve and re-snapshot.
- **Effect UI and multi-tab.** `CollectionQuery` exposes a `Stream`, so it maps onto `Subscription.make`; no adapter yet, and
  no leader election.
- **Write batching and incremental live queries.** Mutations go one per request, and live queries recompute in full.
