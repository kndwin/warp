import { PgClient } from "@effect/sql-pg"
import { Redacted } from "effect"

export const pgUrl = process.env["WARP_PG_URL"] ?? "postgres://warp@localhost:5433/warp_test"

export const PgTest = PgClient.layer({ url: Redacted.make(pgUrl) })
