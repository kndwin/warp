import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const CreateMembersMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE members (
      id text PRIMARY KEY,
      "workspaceId" text NOT NULL,
      name text NOT NULL,
      email text NOT NULL
    )`
})
