import { Deferred, Effect, Option, Redacted, Schedule, Schema } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { SqlClient } from "effect/sql"
import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import type { CapturedChangeSchema } from "../change-log/change-log.schema.ts"
import * as LogFeed from "../log-feed/log-feed.make.ts"
import * as PostgresRow from "../postgres-row/postgres-row.make.ts"

const ElectricMessageSchema = Schema.Struct({
  value: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  old_value: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  headers: Schema.Struct({
    operation: Schema.optional(Schema.Literals(["insert", "update", "delete"])),
    control: Schema.optional(Schema.String),
    lsn: Schema.optional(Schema.Union([Schema.String, Schema.Number])),
    txids: Schema.optional(Schema.Array(Schema.Union([Schema.String, Schema.Number])))
  })
})

const decodeMessages = Schema.decodeUnknownEffect(Schema.Array(ElectricMessageSchema))

export const make = (options: { readonly url: string; readonly secret: Option.Option<Redacted.Redacted> }) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const http = yield* HttpClient.HttpClient
    const scope = yield* Effect.scope
    const log = yield* LogFeed.make()
    const decode = PostgresRow.make(sql)

    const request = (
      table: string,
      position: { readonly handle?: string | undefined; readonly offset: string },
      live: boolean
    ) => {
      const params: Record<string, string> = { table, replica: "full", offset: position.offset }
      if (position.handle !== undefined) {
        params["handle"] = position.handle
      }
      if (live) {
        params["live"] = "true"
      }
      if (Option.isSome(options.secret)) {
        params["secret"] = Redacted.value(options.secret.value)
      }
      return http.execute(HttpClientRequest.get(options.url).pipe(HttpClientRequest.setUrlParams(params))).pipe(
        Effect.flatMap((response) =>
          Effect.gen(function* () {
            const handle = response.headers["electric-handle"] ?? position.handle
            const offset = response.headers["electric-offset"] ?? position.offset
            const upToDate = response.headers["electric-up-to-date"] !== undefined
            if (response.status === 409) {
              return { handle: undefined, offset: "-1", messages: [], refetch: true, upToDate: false }
            }
            if (response.status === 204) {
              return { handle, offset, messages: [], refetch: false, upToDate: true }
            }
            if (response.status >= 400) {
              return yield* Effect.fail(new Error(`Electric answered ${response.status} for ${table}`))
            }
            const messages = yield* Effect.flatMap(response.json, decodeMessages)
            return { handle, offset, messages, refetch: false, upToDate }
          })
        ),
        Effect.scoped
      )
    }

    const apply = Effect.fnUntraced(function* (
      table: string,
      messages: ReadonlyArray<typeof ElectricMessageSchema.Type>
    ) {
      const groups = new Map<string, Array<typeof ElectricMessageSchema.Type>>()
      for (const message of messages) {
        if (message.headers.operation === undefined) {
          continue
        }
        const lsn = String(message.headers.lsn ?? "")
        groups.set(lsn, [...(groups.get(lsn) ?? []), message])
      }
      for (const group of groups.values()) {
        const changes: Array<typeof CapturedChangeSchema.Type> = []
        for (const message of group) {
          const op = message.headers.operation ?? "insert"
          const value: typeof RowSchema.Type | null = message.value ?? null
          let before: typeof RowSchema.Type | null = { ...value, ...message.old_value }
          let after = value
          if (op === "insert") {
            before = null
          }
          if (op === "delete") {
            after = null
          }
          const [old, row] = yield* decode(table, [before, after])
          const txid = message.headers.txids?.[0]
          changes.push({
            txid: txid?.toString() ?? null,
            tbl: table,
            op,
            old: old ?? null,
            new: row ?? null
          })
        }
        yield* log.push(changes)
      }
    })

    const catchUp = Effect.fnUntraced(function* (table: string) {
      let position: { readonly handle?: string | undefined; readonly offset: string } = { offset: "-1" }
      while (true) {
        const next = yield* request(table, position, false)
        position = { handle: next.handle, offset: next.offset }
        if (next.upToDate && !next.refetch) {
          return position
        }
        if (next.refetch) {
          position = { offset: "-1" }
        }
      }
    })

    const follow = (table: string, ready: Deferred.Deferred<void>) =>
      Effect.gen(function* () {
        let position = yield* catchUp(table)
        yield* Deferred.succeed(ready, undefined)
        while (true) {
          const next = yield* request(table, position, true)
          if (next.refetch) {
            yield* Effect.logWarning(
              `Electric asked Warp to refetch ${table}; changes since its last offset are skipped`
            )
            position = yield* catchUp(table)
            continue
          }
          yield* apply(table, next.messages)
          position = { handle: next.handle, offset: next.offset }
        }
      }).pipe(
        Effect.catchCause((cause) => Effect.logWarning(`following ${table} on Electric failed, starting again`, cause)),
        Effect.repeat(Schedule.spaced("1 second"))
      )

    const watching = new Set<string>()

    const watch = Effect.fnUntraced(function* (tables: ReadonlyArray<string>) {
      const readies: Array<Deferred.Deferred<void>> = []
      for (const table of tables.filter((t) => !watching.has(t))) {
        watching.add(table)
        const ready = yield* Deferred.make<void>()
        readies.push(ready)
        yield* Effect.forkIn(follow(table, ready), scope)
      }
      for (const ready of readies) {
        yield* Deferred.await(ready)
      }
    })

    const write = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        const value = yield* effect
        const [row] = yield* sql<{ readonly txid: string }>`SELECT pg_current_xact_id()::text AS txid`
        return { txid: row?.txid ?? "", value }
      }).pipe(sql.withTransaction)

    return {
      install: () => Effect.void,
      watch,
      readAfter: log.readAfter,
      release: log.release,
      snapshot: log.snapshot,
      write,
      follow: log.follow
    }
  })
