# Warp

Warp is an Effect-native sync engine. It sits beside Weft and Reed, which share its tooling, conventions and docs layout.

## Layout

- `packages/*`: `schema`, `server`, `server-qb`, `server-reylo` and `client`.
- `apps/docs`: the docs at https://warp.kndwin.dev, built with Weft and `@effect/ui`.
- `apps/example-issues`: an issue board with effect-ui and React clients and three servers. Its e2e suite needs
  Postgres and MySQL (`WARP_PG_URL`, `WARP_MYSQL_URL`; defaults in the README).
- `+reed/`: the rules this repo is checked with.

Scripts run on Bun, installed as a dev dependency. Use pnpm (the version is pinned in `package.json`).

## Conventions

Conventions are Reed rules: one flat `+reed/<rule>/` folder each, holding `<rule>.rule.ts` (its description and
examples), a `*.rule-file-kind.ts` per file kind it introduces and a `*.rule-lint.ts` per lint. Shared rules come
from Reed's registry (`reed add <rule> --force` to update one); repo-only rules live next to them. `pnpm reed dev`
shows every rule, where it applies and what it finds. The ones you'll hit most:

- Files are named by kind: `x.pure.ts`, `x.pure.map.ts`, `x.schema.ts`, `x.constant.ts`, `x.make.ts`, `x.build.ts`,
  `x.component.ts`, `x.update.ts`, `x.view.ts`, `x.command.ts`. A file of no declared kind fails `reed check`.
- Pure files export functions only. Each takes one object parameter typed from a Schema in a `*.schema.ts`, and has a
  colocated test (`x.pure.ts` → `x.pure.test.ts`). A private helper in one is written the same way: one object
  parameter (its type may be inline) and a `get…`, `compose…`, `is…`, `has…`, `should…` or `mapXToY` name.
- No comments, no ternaries (use `Match` from `effect`), braces on every `if` and `for`.
- The file kind decides how its functions are named (`function-names`): `get…` in a `*.pure.ts`, `map…To…` in a
  `*.pure.map.ts`, `is…`/`has…` in a `*.pure.predicate.ts`.
- Tests are written as `// Arrange`, `// Act`, `// Assert`.

## Before you push

- `pnpm run ci` runs what CI runs: format check, lint (oxlint and `reed check`), typecheck, tests, rule tests and the
  build. `pnpm fmt` formats.
- Commits and PR titles follow Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, …). A pre-push hook and CI
  check them.
- Add a line to `## Unreleased` in `CHANGELOG.md` for anything a user would notice.

## Docs

The docs app is `apps/docs` (`pnpm docs`, at http://localhost:5180), laid out like the other two sites: the
introduction is `/`, and every other page is at `/<area>/<page>`. Guide comes first, split into Start, Concepts and
Tooling, and Reference comes last. Every page is also Markdown (`<page>.md`), with `llms.txt` and `llms-full.txt`.
When you move a page, add its old address to the redirects so the old link keeps working.

## Releasing

Set every package's `version`, then push a `v<version>` tag. The tag must match the versions, or the release fails.
It runs CI, deploys the docs to Cloudflare and creates the GitHub release.
