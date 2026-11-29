/**
 * Shape logs on durable streams.
 *
 * - `resolve` creates a shape's stream on first request: a snapshot taken at
 *   a known outbox position, then a `snapshot-end` control message.
 * - A fan-out fiber tails the outbox and appends each change to every shape
 *   it affects, applying the move-in / move-out rule.
 */
import { Context, Effect, Layer, Schedule, Schema, Semaphore } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { SqlClient } from "effect/sql"
import * as Expr from "../schema/Expr.ts"
import { MutationRejected, type ShapeMessage, ShapeNotFound } from "../schema/Protocol.ts"
import * as Shape from "../schema/Shape.ts"
import * as Outbox from "./Outbox.ts"

export interface Config {
  readonly shapes: ReadonlyArray<Shape.Any>
  /** Where the server writes streams. */
  readonly streamsUrl: string
  /** Where clients read them (a CDN in production). Defaults to `streamsUrl`. */
  readonly publicStreamsUrl?: string
}

interface ActiveShape {
  readonly shape: Shape.Any
  readonly path: string
  readonly matches: (row: Record<string, unknown>) => boolean
  readonly toWire: (row: Record<string, unknown>) => Effect.Effect<unknown, Schema.SchemaError>
  position: number
}

export class Shapes extends Context.Service<Shapes, {
  readonly resolve: (
    name: string,
    params: unknown
  ) => Effect.Effect<{ readonly streamUrl: string; readonly generation: number }, ShapeNotFound | MutationRejected>
}>()("warp/server/Shapes") {}

export const layer = (config: Config) =>
  Layer.effect(
    Shapes,
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient
      const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
      const byName = new Map(config.shapes.map((s) => [s.name, s]))
      const active = new Map<string, ActiveShape>()
      // Shape creation and fan-out never interleave, so a new shape's
      // position can't be skipped by a fan-out batch in flight.
      const lock = yield* Semaphore.make(1)

      const append = (path: string, messages: ReadonlyArray<ShapeMessage>) =>
        messages.length === 0
          ? Effect.void
          : http.execute(HttpClientRequest.post(`${config.streamsUrl}${path}`).pipe(
            HttpClientRequest.bodyJsonUnsafe(messages)
          )).pipe(Effect.scoped)

      const create = (shape: Shape.Any, params: Record<string, Expr.Json>) =>
        Effect.gen(function*() {
          const { hash, where } = Shape.instantiate(shape, params)
          const existing = active.get(hash)
          if (existing) return existing
          const table = shape.table
          const path = `/shapes/${table.name}/${hash}`
          const predicate = Expr.toPredicate(where)
          const toWire = (row: Record<string, unknown>): Effect.Effect<unknown, Schema.SchemaError> =>
            Schema.decodeUnknownEffect(shape.row)(row).pipe(Effect.flatMap(Schema.encodeEffect(shape.row))) as any

          // Snapshot under the outbox lock: no tracked write can commit
          // between reading the position and reading the rows.
          const { position, rows } = yield* Effect.gen(function*() {
            yield* sql`SELECT pg_advisory_xact_lock(${Outbox.LOCK_ID})`
            const [pos] = yield* sql<{ p: string }>`SELECT coalesce(max(id), 0) AS p FROM warp_changes`
            const rows = yield* sql<{ row: Record<string, unknown> }>`
              SELECT to_jsonb(${sql(table.name)}) AS row FROM ${sql(table.name)}
              WHERE ${Expr.toFragment(where, sql)}`
            return { position: Number(pos!.p), rows: rows.map((r) => r.row) }
          }).pipe(sql.withTransaction)

          const snapshot: Array<ShapeMessage> = []
          for (const row of rows) {
            snapshot.push({ _tag: "insert", key: String(row[table.primaryKey]), value: yield* toWire(row), txid: null })
          }
          snapshot.push({ _tag: "control", control: "snapshot-end" })

          yield* http.execute(HttpClientRequest.put(`${config.streamsUrl}${path}`).pipe(
            HttpClientRequest.bodyJsonUnsafe(snapshot)
          )).pipe(Effect.scoped)

          const entry: ActiveShape = {
            shape,
            path,
            matches: (row) => predicate({ [table.name]: row }),
            toWire,
            position
          }
          active.set(hash, entry)
          yield* Effect.logDebug("shape created", { path, rows: rows.length, position })
          return entry
        })

      const resolve = (name: string, rawParams: unknown) =>
        Effect.gen(function*() {
          const shape = byName.get(name)
          if (!shape) return yield* new ShapeNotFound({ name })
          const params = yield* (Schema.decodeUnknownEffect(shape.params)(rawParams).pipe(
            Effect.flatMap(Schema.encodeEffect(shape.params))
          ) as Effect.Effect<unknown, Schema.SchemaError>).pipe(
            Effect.mapError((e) => new MutationRejected({ reason: e.message }))
          )
          const entry = yield* lock.withPermits(1)(create(shape, params as Record<string, Expr.Json>)).pipe(
            Effect.catchTag("SchemaError", (e) => Effect.fail(new MutationRejected({ reason: e.message }))),
            Effect.orDie
          )
          return { streamUrl: `${config.publicStreamsUrl ?? config.streamsUrl}${entry.path}`, generation: 1 }
        })

      /** The move-in / move-out rule, per change, per shape. */
      const messageFor = (entry: ActiveShape, change: Outbox.Change) =>
        Effect.gen(function*(): Effect.fn.Return<ShapeMessage | undefined, Schema.SchemaError> {
          if (change.tbl !== entry.shape.table.name) return undefined
          const pk = entry.shape.table.primaryKey
          const before = change.old !== null && entry.matches(change.old)
          const after = change.new !== null && entry.matches(change.new)
          if (!before && !after) return undefined
          const key = String((change.new ?? change.old)![pk])
          if (!after) return { _tag: "delete", key, txid: change.txid } // move-out
          const value = yield* entry.toWire(change.new!)
          return before
            ? { _tag: "update", key, value, txid: change.txid }
            : { _tag: "insert", key, value, txid: change.txid } // move-in
        })

      const fanOutOnce = Effect.gen(function*() {
        if (active.size === 0) return
        const from = Math.min(...[...active.values()].map((s) => s.position))
        const changes = yield* Outbox.readAfter(from)
        if (changes.length === 0) return
        for (const entry of active.values()) {
          const messages: Array<ShapeMessage> = []
          for (const change of changes) {
            if (change.id <= entry.position) continue
            const m = yield* messageFor(entry, change)
            if (m) messages.push(m)
          }
          yield* append(entry.path, messages)
          entry.position = changes[changes.length - 1]!.id
        }
      })

      yield* lock.withPermits(1)(fanOutOnce).pipe(
        Effect.catchCause((cause) => Effect.logWarning("fan-out failed, retrying", cause)),
        Effect.repeat(Schedule.spaced("20 millis")),
        Effect.forkScoped
      )

      return Shapes.of({ resolve })
    })
  )
