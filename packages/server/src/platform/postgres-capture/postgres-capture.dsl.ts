import { PgClient } from "@effect/sql-pg"
import { Effect, Option, type Redacted, Schedule } from "effect"
import type { HttpClient } from "effect/http"
import type { CaptureStrategy } from "../capture-strategy/capture-strategy.dsl.ts"
import type { ChangeLog } from "../change-log/change-log.service.ts"
import * as ElectricFeed from "../electric-feed/electric-feed.make.ts"
import * as PostgresNotifyFeed from "../postgres-notify-feed/postgres-notify-feed.make.ts"
import * as PostgresReplicationFeed from "../postgres-replication-feed/postgres-replication-feed.make.ts"

export const Notify = (options?: {
  readonly fallback?: Schedule.Schedule<unknown>
  readonly channel?: string
}): CaptureStrategy<PgClient.PgClient> => ({
  _tag: "PostgresNotify",
  feed: PostgresNotifyFeed.make({
    fallback: options?.fallback ?? Schedule.spaced("5 seconds"),
    channel: options?.channel ?? "warp_changes"
  })
})

export const Replication = (options?: {
  readonly slot?: string
  readonly publication?: string
}): CaptureStrategy<PgClient.PgClient | ChangeLog> => ({
  _tag: "PostgresReplication",
  feed: PostgresReplicationFeed.make({
    slot: options?.slot ?? "warp",
    publication: options?.publication ?? "warp"
  })
})

export const Electric = (options: {
  readonly url: string
  readonly secret?: Redacted.Redacted
}): CaptureStrategy<PgClient.PgClient | HttpClient.HttpClient | ChangeLog> => ({
  _tag: "PostgresElectric",
  feed: Effect.andThen(
    PgClient.PgClient,
    ElectricFeed.make({ url: options.url, secret: Option.fromNullishOr(options.secret) })
  )
})
