import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const CreateProjectsMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE projects (
      id text PRIMARY KEY,
      "workspaceId" text NOT NULL,
      name text NOT NULL
    )`
})
