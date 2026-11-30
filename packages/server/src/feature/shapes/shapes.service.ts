import {
  MutationRejected,
  type ResolvedShapeSchema,
  type ShapeMessageSchema,
  type ShapeNotFound
} from "@warp/schema/protocol-schema"
import type * as Shape from "@warp/schema/shape"
import { Context, Effect, Layer, Match, Schedule, Schema, Semaphore } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { SqlClient } from "effect/sql"
import { outboxLockId } from "../../platform/outbox/outbox.constant.ts"
import type { ChangeSchema, RowSchema } from "../../platform/outbox/outbox.schema.ts"
import { Outbox } from "../../platform/outbox/outbox.service.ts"
import type { ShapeSource } from "../../platform/shape-source/shape-source.make.ts"
import { ShapeSources } from "../../platform/shape-source/shape-source.service.ts"
import { getMove } from "./shapes.pure.ts"

interface ActiveShape {
  readonly source: ShapeSource
  readonly params: Shape.Params<Shape.Any>
  readonly path: string
  readonly toWire: (row: typeof RowSchema.Type) => Effect.Effect<unknown, Schema.SchemaError>
  position: number
}

export class Shapes extends Context.Service<
  Shapes,
  {
    readonly resolve: (
      name: string,
      params: unknown
    ) => Effect.Effect<typeof ResolvedShapeSchema.Type, ShapeNotFound | MutationRejected>
    readonly read: (
      name: string,
      params: unknown
    ) => Effect.Effect<ReadonlyArray<unknown>, ShapeNotFound | MutationRejected>
  }
>()("@warp/server/shapes") {
  static readonly layer = (config: { readonly streamsUrl: string; readonly publicStreamsUrl?: string | undefined }) =>
    Layer.effect(
      Shapes,
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        const outbox = yield* Outbox
        const sources = yield* ShapeSources
        const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
        const active = new Map<string, ActiveShape>()
        const lock = yield* Semaphore.make(1)
        const publicUrl = config.publicStreamsUrl ?? config.streamsUrl

        const send = (
          request: HttpClientRequest.HttpClientRequest,
          messages: ReadonlyArray<typeof ShapeMessageSchema.Type>
        ) => http.execute(HttpClientRequest.bodyJsonUnsafe(request, messages)).pipe(Effect.scoped)

        const append = (path: string, messages: ReadonlyArray<typeof ShapeMessageSchema.Type>) =>
          Match.value(messages.length).pipe(
            Match.when(0, () => Effect.void),
            Match.orElse(() => send(HttpClientRequest.post(`${config.streamsUrl}${path}`), messages))
          )

        const wireOf = (source: ShapeSource) => {
          const decode = Schema.decodeUnknownEffect(source.shape.row)
          const encode = Schema.encodeEffect(source.shape.row)
          return (row: typeof RowSchema.Type) =>
            decode(row).pipe(Effect.flatMap(encode)) as Effect.Effect<unknown, Schema.SchemaError>
        }

        const keyOf = (source: ShapeSource, row: typeof RowSchema.Type) => String(row[source.shape.key])

        const decodeParams = Effect.fnUntraced(function* (source: ShapeSource, raw: unknown) {
          const decode = Schema.decodeUnknownEffect(source.shape.params) as (
            u: unknown
          ) => Effect.Effect<Shape.Params<Shape.Any>, Schema.SchemaError>
          const encode = Schema.encodeEffect(source.shape.params) as (
            u: unknown
          ) => Effect.Effect<unknown, Schema.SchemaError>
          const params = yield* decode(raw).pipe(Effect.mapError((e) => new MutationRejected({ reason: e.message })))
          const encoded = yield* encode(params).pipe(Effect.orDie)
          return { params, identity: JSON.stringify([source.shape.name, encoded]) }
        })

        const create = Effect.fnUntraced(function* (
          source: ShapeSource,
          params: Shape.Params<Shape.Any>,
          identity: string
        ) {
          const existing = active.get(identity)
          if (existing) {
            return existing
          }
          const path = `/shapes/${source.shape.name}/${crypto.randomUUID()}`
          const toWire = wireOf(source)
          const { position, rows } = yield* Effect.gen(function* () {
            yield* sql`SELECT pg_advisory_xact_lock(${outboxLockId})`
            const [latest] = yield* sql<{ readonly p: string }>`SELECT coalesce(max(id), 0) AS p FROM warp_changes`
            return { position: Number(latest?.p ?? 0), rows: yield* source.snapshot(params) }
          }).pipe(sql.withTransaction)

          const snapshot: Array<typeof ShapeMessageSchema.Type> = []
          for (const row of rows) {
            snapshot.push({ _tag: "insert", key: keyOf(source, row), value: yield* toWire(row), txid: null })
          }
          snapshot.push({ _tag: "control", control: "snapshot-end" })
          yield* send(HttpClientRequest.put(`${config.streamsUrl}${path}`), snapshot)

          const entry: ActiveShape = { source, params, path, toWire, position }
          active.set(identity, entry)
          return entry
        })

        const resolve = Effect.fn("Shapes.resolve")(function* (name: string, raw: unknown) {
          const source = yield* sources.get(name)
          const { params, identity } = yield* decodeParams(source, raw)
          const entry = yield* lock
            .withPermits(1)(create(source, params, identity))
            .pipe(
              Effect.catchTag("SchemaError", (e) => Effect.fail(new MutationRejected({ reason: e.message }))),
              Effect.orDie
            )
          return { streamUrl: `${publicUrl}${entry.path}`, generation: 1 }
        })

        const read = Effect.fn("Shapes.read")(function* (name: string, raw: unknown) {
          const source = yield* sources.get(name)
          const { params } = yield* decodeParams(source, raw)
          const toWire = wireOf(source)
          const rows = yield* source.snapshot(params).pipe(Effect.orDie)
          return yield* Effect.forEach(rows, toWire).pipe(
            Effect.mapError((e) => new MutationRejected({ reason: e.message }))
          )
        })

        const messagesFor = Effect.fnUntraced(function* (
          entry: ActiveShape,
          changes: ReadonlyArray<typeof ChangeSchema.Type>
        ) {
          const relevant = changes.filter((c) => c.id > entry.position && c.tbl === entry.source.table)
          const rows = relevant.flatMap((c) => [c.old, c.new].filter((r): r is typeof RowSchema.Type => r !== null))
          const hits = yield* entry.source.matches(entry.params, rows)
          let i = 0
          const next = (row: typeof RowSchema.Type | null) => {
            if (row === null) {
              return false
            }
            return hits[i++] === true
          }
          const messages: Array<typeof ShapeMessageSchema.Type> = []
          for (const change of relevant) {
            const before = next(change.old)
            const after = next(change.new)
            const key = keyOf(entry.source, change.new ?? change.old ?? {})
            const previousKey = keyOf(entry.source, change.old ?? change.new ?? {})
            if (previousKey !== key) {
              if (before) {
                messages.push({ _tag: "delete", key: previousKey, txid: change.txid })
              }
              if (after) {
                messages.push({ _tag: "insert", key, value: yield* entry.toWire(change.new ?? {}), txid: change.txid })
              }
              continue
            }
            const move = getMove({ before, after })
            if (move === "delete") {
              messages.push({ _tag: "delete", key, txid: change.txid })
            } else if (move === "insert" || move === "update") {
              messages.push({ _tag: move, key, value: yield* entry.toWire(change.new ?? {}), txid: change.txid })
            }
          }
          return messages
        })

        const retire = (identity: string, entry: ActiveShape, cause: unknown) =>
          Effect.gen(function* () {
            active.delete(identity)
            yield* Effect.logWarning(`shape ${entry.path} failed, its clients must refetch`, cause)
            yield* append(entry.path, [{ _tag: "control", control: "must-refetch" }]).pipe(
              Effect.catchCause(() => Effect.void)
            )
          })

        const fanOutOnce = Effect.gen(function* () {
          if (active.size === 0) {
            return
          }
          const from = Math.min(...[...active.values()].map((s) => s.position))
          const changes = yield* outbox.readAfter(from)
          const last = changes.at(-1)
          if (last === undefined) {
            return
          }
          for (const [identity, entry] of active) {
            yield* Effect.gen(function* () {
              yield* append(entry.path, yield* messagesFor(entry, changes))
              entry.position = last.id
            }).pipe(Effect.catchCause((cause) => retire(identity, entry, cause)))
          }
        })

        yield* lock
          .withPermits(1)(fanOutOnce)
          .pipe(
            Effect.catchCause((cause) => Effect.logWarning("fan-out failed, retrying", cause)),
            Effect.repeat(Schedule.spaced("20 millis")),
            Effect.forkScoped
          )

        return Shapes.of({ resolve, read })
      })
    )
}
