import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const CreateIssuesMigration = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`
    CREATE TABLE issues (
      id text PRIMARY KEY,
      "projectId" text NOT NULL,
      "assigneeId" text,
      title text NOT NULL CHECK (title <> ''),
      closed boolean NOT NULL DEFAULT false
    )`
})
