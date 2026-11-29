import type { MutationResult } from "@warp/schema/ProtocolSchema"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export const make = <A, E, R>(write: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    return yield* Effect.gen(function* () {
      const value = yield* write
      const [row] = yield* sql<{ readonly txid: string }>`SELECT pg_current_xact_id()::text AS txid`
      const result: MutationResult = { txid: row?.txid ?? "" }
      return { ...result, value }
    }).pipe(sql.withTransaction)
  })
