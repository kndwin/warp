# rule: migration files

A `*.migration.ts` file holds **one schema change** for the feature it sits in, as an Effect that needs only
`SqlClient`. effect's `Migrator` runs them in order and records which have run, so each runs once per database.

```ts
export const CreateTodosMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`CREATE TABLE IF NOT EXISTS todos (…)`
})
```

- Every export is an Effect named `…Migration`.
- The server's composition lists them for `Migrator.fromRecord`, keyed `<id>_<name>`
  (`"2_create_todos": CreateTodosMigration`). Ids only grow; a shipped migration is never edited, only followed by a
  new one.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring the Effect runs nothing; the Migrator
  runs it.

## ✅

```ts good
import { Effect } from "effect"

export const CreateTagsMigration = Effect.void
```

## ❌ a migration without the suffix → function-names/prefix

```ts bad
import { Effect } from "effect"

export const createTags = Effect.void
```
