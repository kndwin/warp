# rule: table files

A `*.table.ts` file, on a server, declares **an effect-qb table**: its columns, types, keys and defaults. It is the
one place a table is defined. A `QbShape` source filters it (`+rule/shape-source-files/shape-source-files.md`),
handlers query it with effect-qb, and effect-db generates and applies its migrations from it.

```ts
export const IssueTable = Table.make("issues", {
  id: Column.text().pipe(Column.primaryKey),
  projectId: Column.text(),
  closed: Column.boolean().pipe(Column.default(Query.literal(false)))
})
```

- Every export is a table named `…Table`, made with effect-qb's `Table.make(name, columns)`, optionally piped
  through table options such as `Check.make(…)` (`table-files/effect-qb-table`).
- Column names match the shape contract's row fields (`"projectId"`), so Warp can rebuild rows from `to_jsonb`.
- Migrations are not hand-written: the app's `database` package runs `effectdb migrate generate` over
  `../server/src/**/*.table.ts` and commits the SQL it writes; `effectdb migrate up` applies it.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring a table runs nothing.

## ✅

```ts good path=packages/__rules__/src/note.table.ts
import { Column, Table } from "effect-qb"

export const NoteTable = Table.make("notes", { id: Column.text().pipe(Column.primaryKey) })
```

## ❌ a table without the suffix → function-names/prefix

```ts bad path=packages/__rules__/src/memo.table.ts
import { Column, Table } from "effect-qb"

export const memos = Table.make("memos", { id: Column.text().pipe(Column.primaryKey) })
```

## ❌ something other than a table → table-files/effect-qb-table

```ts bad path=packages/__rules__/src/draft.table.ts
export const DraftTable = { name: "drafts" }
```
