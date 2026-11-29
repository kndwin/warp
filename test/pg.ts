import { PgClient } from "@effect/sql-pg"
import { Redacted } from "effect"

/**
 * Postgres for tests. Defaults to the local test cluster; override with
 * WARP_PG_URL (e.g. postgres://user@host:5432/db).
 */
export const pgUrl = process.env.WARP_PG_URL ?? "postgres://warp@localhost:5433/warp_test"

export const PgTest = PgClient.layer({ url: Redacted.make(pgUrl) })
