import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const CreateTodosMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE IF NOT EXISTS todos (
      id text PRIMARY KEY,
      "orgId" text NOT NULL,
      "assigneeId" text,
      title text NOT NULL CHECK (title <> ''),
      done boolean NOT NULL DEFAULT false
    )`
})
