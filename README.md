<p align="center">
  <img src="tools/assets/logo.svg" alt="" width="96" height="96" />
</p>

<h1 align="center">Warp</h1>

<p align="center">
  An Effect-native sync engine.
  <br />
  <a href="https://warp.kndwin.dev"><strong>Docs</strong></a> ·
  <a href="https://warp.kndwin.dev/guide/get-started">Get started</a> ·
  <a href="apps/example-issues">Example</a>
</p>

Describe the data a screen needs once, as a shape: a contract of params, row Schema and key, with no storage in it.
Serve it from Postgres, MySQL or SQLite over your own tables, through effect/sql, effect-qb or reylo. Read it in the
client from a local collection that stays live, saves itself on the device, and takes writes before the server answers.

Warp sits beside [Weft](https://github.com/kndwin/weft), a themeable design system, and
[Reed](https://github.com/kndwin/reed), conventions as code.

## Install

Warp isn't published yet: its packages export TypeScript source and are used from this workspace. To try it, clone the
repo and run the example issue board against one of its servers (see [Apps](#apps)), or follow
[Get started](https://warp.kndwin.dev/guide/get-started).

## How it fits

```ts
// shared: the contract
export const IssueShape = Shape.make("issues", { params: { projectId: Schema.String }, row: IssueRowSchema, key: "id" })

// server: a source over your table, and a change feed on your SqlClient
const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) => CollectionExpression.eq(row.projectId, params.projectId)
})
const Feed = ChangeFeed.layer()

// client: a collection, read in effect-ui or React
class IssueCollection extends DurableStreamCollection.Service<IssueCollection>()("app/Issue", { shape: IssueShape }) {}
```

A trigger records every change to a tracked table, whoever makes it. Warp asks the database which open shapes each
change belongs to and appends it to their streams; collections apply it, and settle their own pending writes.

## Packages

| package              | what it is                                                                        |
| :------------------- | :-------------------------------------------------------------------------------- |
| `@warp/schema`       | `Shape.make`, `CollectionExpression` and the protocol                             |
| `@warp/server`       | `SqlShape`, `ChangeFeed` (Postgres, MySQL, SQLite), shape streams and mutations   |
| `@warp/server-qb`    | `QbShape` and `QbSql`, for effect-qb                                              |
| `@warp/server-reylo` | `ReyloShape` and `ReyloSql`, for reylo's typed `.sql` queries                     |
| `@warp/client`       | `DurableStreamCollection`, `QueryCollection`, `CollectionQuery`, `SettleStrategy` |

## Apps

| app                                       | what it is                                                                                                            |
| :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `apps/docs`                               | the docs at [warp.kndwin.dev](https://warp.kndwin.dev): effect-ui, styled with [weft](https://github.com/kndwin/weft) |
| `apps/example-issues/client-effect-ui`    | the issue board in effect-ui                                                                                          |
| `apps/example-issues/client-effect-react` | the same board in React, through `@effect/atom-react`                                                                 |
| `apps/example-issues/server-sql`          | effect/sql on SQLite                                                                                                  |
| `apps/example-issues/server-qb`           | effect-qb on Postgres, migrations by effect-db                                                                        |
| `apps/example-issues/server-reylo`        | reylo on MySQL, migrations by reylo                                                                                   |

Both clients share one collections package, and its e2e suite runs against all three servers.

## Develop

Scripts run on Bun, which is installed as a dev dependency. The e2e suite needs Postgres and MySQL 8.0.38+ (SQLite
runs in memory): `WARP_PG_URL` defaults to `postgres://warp@localhost:5433/warp_test`, `WARP_MYSQL_URL` to
`mysql://warp:warp@127.0.0.1:3307/warp_test`. The capture strategy tests also need Postgres with
`wal_level = logical`, an [Electric](https://electric-sql.com) server on that database at `WARP_ELECTRIC_URL`
(default `http://localhost:3010/v1/shape`; CI runs `electricsql/electric:1.8.1`), and a MySQL user with
`REPLICATION SLAVE, REPLICATION CLIENT` on a server with `binlog_format = ROW`.

```bash
pnpm install
pnpm docs            # the docs, at http://localhost:5180
pnpm reed dev        # browse the rules, where they apply and what they find
pnpm run ci          # format, lint, typecheck, tests, rule tests and build
```

- Conventions are [Reed](https://github.com/kndwin/reed) rules: one flat `+reed/<rule>/` folder each. `pnpm lint`
  runs the lints through oxlint (`ReedOxlint`) and `reed check`, and `pnpm test:rules` runs every rule's examples
  (`reed test`). Reed checks each package's `src/`, plus config files and the rule files themselves
  (`workspace.include`).
- The docs are laid out like Weft's and Reed's: the introduction is `/`, and every other page is at
  `/<area>/<page>`. Guide comes first, split into Start, Concepts and Tooling, and Reference comes last.
- Commits and PR titles follow [Conventional Commits](https://www.conventionalcommits.org/), checked by a pre-push
  hook and in CI.
- To release, set every package's `version`, then push a `v<version>` tag; the release fails if they don't match.
  The tag runs CI and deploys the docs to Cloudflare with Alchemy. That needs the `CLOUDFLARE_API_TOKEN`
  and `CLOUDFLARE_ACCOUNT_ID` secrets, and the `kndwin.dev` zone in that account.
- Pushing a `v*` tag also creates the GitHub release.
- [Renovate](https://docs.renovatebot.com) opens grouped dependency updates on Mondays (`.github/renovate.json`).
- [AGENTS.md](AGENTS.md) sums up the layout and conventions for coding agents.
- [CHANGELOG.md](CHANGELOG.md) lists every release.

## License

[MIT](LICENSE)
