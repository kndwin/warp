import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const CreateUsersMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY,
      "orgId" text NOT NULL,
      name text NOT NULL,
      "passwordHash" text NOT NULL
    )`
})
