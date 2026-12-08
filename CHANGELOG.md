# Changelog

Each `v*` tag deploys the docs to [warp.kndwin.dev](https://warp.kndwin.dev). Releases are on [GitHub](https://github.com/kndwin/warp/releases).

## Unreleased

- feat(server)!: `ChangeLog` (`@warp/server/change-log`) is where Replication, Electric and Binlog keep the changes they have read; those strategies now require it, and `ChangeLog.layerMemory` keeps them in memory as before
- feat(server): `PostgresCapture.Notify` (`@warp/server/postgres-capture`) wakes Warp with `LISTEN/NOTIFY` the moment a write commits, with a fallback schedule; the Postgres example server uses it
- feat(server): `PostgresCapture.Replication` reads the write-ahead log through a replication slot (pgoutput), with no triggers
- feat(server): `MysqlCapture.Binlog` (`@warp/server/mysql-capture`) reads row events from the binlog, with no triggers; Warp's writes carry their txid through a BLACKHOLE table and other writes their GTID
- feat(server): `PostgresCapture.Electric` follows each table on an Electric server's shape API
- feat(server)!: `@warp/server/capture-strategy` is a namespace (`import * as CaptureStrategy`), a strategy carries the feed it builds, and `ChangeFeed` gains `watch` and `release`
- build: CI runs Postgres with logical replication and an Electric 1.8.1 container
- feat(server)!: one `ChangeFeed.layer()` replaces `ChangeFeed.postgres`, `.mysql` and `.sqlite`; it picks the feed from the dialect of the `SqlClient` layer you provide (`PgClient`, `MysqlClient` or `SqliteClient`)
- docs: the change feeds guide shows the feed plugged into each client layer
- feat(server)!: `ChangeFeed.layer` is now a function, `ChangeFeed.layer({ capture })`; `CaptureStrategy.Poll({ schedule })` from `@warp/server/capture-strategy` reads the feed on any Effect `Schedule`, restarting it after changes and after `/mutations` writes, so a capped `Schedule.exponential` polls quickly while busy and slowly while idle (the default is every 20 ms, as before)

## v0.0.13 — 2026-12-02

- docs: the sync demo's code tabs are the code behind it: the four-column issue shape, its source, the collection, the filter query and the client view
- docs: the sync demo's projects are `web` and `mobile`, picked by `projectId`, and it sits under the hero without a heading
- build: every package is at 0.0.13

## v0.0.12 — 2026-12-02

- build: Effect 4.2.0 across every package and example (effect-db's migrations stay on 4.0)
- docs: the introduction shows two live clients on one issues table, each subscribed to its own shape, with the server rows and the change feed beneath them
- build: a `v*` tag must match every package's `version`, or the release stops before publishing
- build: Renovate config with grouped updates, and an `AGENTS.md` (read by `CLAUDE.md`) for coding agents
- build: every package has a homepage, repository and licence, and is at 0.0.12, so `v0.0.12` passes the release check that stopped `v0.0.11`
- build: pnpm 11, Node 24 in CI, oxlint 1.96 and the same TypeScript settings as Weft and Reed; `pnpm docs` starts the docs
- build: the example's effect-ui client uses Weft v0.1.0, like the docs
- ci: the checks workflow matches Weft's and Reed's, and a `v*` tag runs CI before deploying the docs, then creates the GitHub release
- docs: unknown addresses get a real 404 page, and old addresses redirect with a 301
- docs: each page is prerendered with its own title, description and canonical address, plus a `sitemap.xml`
- docs: links to Weft and Reed in the sidebar
- chore: MIT licence and this changelog

## v0.0.7 — 2026-12-01

- docs: the introduction, header and sidebar are laid out like Reed's, on Weft v0.1.0
- docs: the docs move to [warp.kndwin.dev](https://warp.kndwin.dev)

## v0.0.6 — 2026-12-01

- docs: every page as Markdown, `llms.txt`, Copy page, and link previews

## v0.0.5 — 2026-12-01

- docs: every page sits under its area (`/guide`, `/integrations`, `/reference`), and the old addresses redirect
- feat(docs): code examples formatted to fit, one code block per example, and SQL highlighting
- feat(docs): follow the system colour scheme

## v0.0.4 — 2026-12-01

- feat(docs): the introduction is the logo, the links and the code

## v0.0.2 — 2026-12-01

- feat(docs): reference pages, header tabs, system dark mode and tidier code blocks

## v0.0.1 — 2026-12-01

- feat: shapes, collections and change feeds for Postgres, MySQL and SQLite, served through effect/sql, effect-qb or reylo
- feat(docs): an effect-ui docs site styled with Weft, deployed to Cloudflare on each `v*` tag
- ci: MySQL and Postgres in CI
