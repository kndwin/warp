import { PgClient } from "@effect/sql-pg"
import { Deferred, Effect, Queue, Redacted, Schedule, Stream } from "effect"
import { SqlClient } from "effect/sql"
import { LogicalReplicationService, type Pgoutput, PgoutputPlugin } from "pg-logical-replication"
import type { ChangeSchema, RowSchema } from "../change-feed/change-feed.schema.ts"
import type { CapturedChangeSchema } from "../change-log/change-log.schema.ts"
import * as LogFeed from "../log-feed/log-feed.make.ts"
import * as PostgresRow from "../postgres-row/postgres-row.make.ts"

const rowOf = (row: Record<string, unknown> | null | undefined): typeof RowSchema.Type | null => {
  if (row === null || row === undefined) {
    return null
  }
  return JSON.parse(JSON.stringify(row)) as typeof RowSchema.Type
}

export const make = (options: { readonly slot: string; readonly publication: string }) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const pg = yield* PgClient.PgClient
    const log = yield* LogFeed.make()
    const decode = PostgresRow.make(sql)

    const configured = pg.config.password
    const password = yield* Effect.suspend(() => {
      if (configured === undefined || Redacted.isRedacted(configured)) {
        return Effect.succeed(configured)
      }
      return configured
    })
    const connection = {
      connectionString: pg.config.url && Redacted.value(pg.config.url),
      host: pg.config.host,
      port: pg.config.port,
      database: pg.config.database,
      user: pg.config.username,
      password: password && Redacted.value(password)
    }

    const install = Effect.fn("PostgresReplicationFeed.install")(function* (tables: ReadonlyArray<string>) {
      for (const t of tables) {
        yield* sql`ALTER TABLE ${sql(t)} REPLICA IDENTITY FULL`
      }
      const [publication] = yield* sql`SELECT 1 FROM pg_publication WHERE pubname = ${options.publication}`
      if (publication === undefined) {
        yield* sql`CREATE PUBLICATION ${sql(options.publication)}`
      }
      const published = yield* sql<{ readonly name: string }>`
        SELECT tablename AS name FROM pg_publication_tables WHERE pubname = ${options.publication}`
      for (const t of tables.filter((name) => !published.some((p) => p.name === name))) {
        yield* sql`ALTER PUBLICATION ${sql(options.publication)} ADD TABLE ${sql(t)}`
      }
    })

    const ready = yield* Deferred.make<void>()

    const openSlot = Effect.gen(function* () {
      if (yield* Deferred.isDone(ready)) {
        return
      }
      const [slot] = yield* sql`SELECT 1 FROM pg_replication_slots WHERE slot_name = ${options.slot}`
      if (slot === undefined) {
        yield* sql`SELECT slot_name FROM pg_create_logical_replication_slot(${options.slot}, 'pgoutput')`
      }
      yield* sql`SELECT slot_name FROM pg_replication_slot_advance(${options.slot}, pg_current_wal_lsn())`
      yield* Deferred.succeed(ready, undefined)
    })

    const messages = Stream.callback<Pgoutput.Message, Error>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const service = new LogicalReplicationService(connection, { acknowledge: { auto: true, timeoutSeconds: 10 } })
          service.on("data", (_lsn: string, message: Pgoutput.Message) => {
            Queue.offerUnsafe(queue, message)
          })
          service.on("error", (error: Error) => {
            Effect.runFork(Queue.fail(queue, error))
          })
          service
            .subscribe(new PgoutputPlugin({ protoVersion: 1, publicationNames: [options.publication] }), options.slot)
            .catch((error: Error) => Effect.runFork(Queue.fail(queue, error)))
          return service
        }),
        (service) => Effect.promise(() => service.stop())
      )
    )

    let xid = ""
    let pending: Array<{
      readonly tbl: string
      readonly op: (typeof ChangeSchema.Type)["op"]
      readonly old: typeof RowSchema.Type | null
      readonly new: typeof RowSchema.Type | null
    }> = []

    const commit = Effect.gen(function* () {
      const changes = pending
      pending = []
      const decoded: Array<typeof CapturedChangeSchema.Type> = []
      for (const change of changes) {
        const [before, after] = yield* decode(change.tbl, [change.old, change.new])
        decoded.push({ txid: xid, tbl: change.tbl, op: change.op, old: before ?? null, new: after ?? null })
      }
      yield* log.push(decoded)
    })

    const handle = (message: Pgoutput.Message) => {
      if (message.tag === "begin") {
        xid = String(message.xid)
        pending = []
        return Effect.void
      }
      if (message.tag === "insert") {
        pending.push({ tbl: message.relation.name, op: "insert", old: null, new: rowOf(message.new) })
        return Effect.void
      }
      if (message.tag === "update") {
        pending.push({ tbl: message.relation.name, op: "update", old: rowOf(message.old), new: rowOf(message.new) })
        return Effect.void
      }
      if (message.tag === "delete") {
        pending.push({ tbl: message.relation.name, op: "delete", old: rowOf(message.old ?? message.key), new: null })
        return Effect.void
      }
      if (message.tag === "commit") {
        return commit
      }
      return Effect.void
    }

    const replicate = openSlot.pipe(
      Effect.andThen(Stream.runForEach(messages, handle)),
      Effect.catchCause((cause) => Effect.logWarning("replication stopped, starting again", cause)),
      Effect.repeat(Schedule.spaced("1 second"))
    )
    yield* Effect.forkScoped(replicate)

    const write = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const value = yield* effect
        const [row] = yield* sql<{ readonly txid: string }>`SELECT (pg_current_xact_id()::xid)::text AS txid`
        return { txid: row?.txid ?? "", value }
      }).pipe(sql.withTransaction)

    return {
      install,
      watch: () => Deferred.await(ready),
      readAfter: log.readAfter,
      release: log.release,
      snapshot: log.snapshot,
      write,
      follow: log.follow
    }
  })
