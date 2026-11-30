import { mapExprToFragment, mapExprToPredicate } from "@warp/schema/expr-map"
import type { ParamsSchema } from "@warp/schema/expr-schema"
import * as Shape from "@warp/schema/shape"
import {
  MutationRejected,
  type ResolvedShapeSchema,
  type ShapeMessageSchema,
  ShapeNotFound
} from "@warp/schema/protocol-schema"
import { Context, Effect, Layer, Match, Schedule, Schema, Semaphore } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { SqlClient } from "effect/sql"
import { outboxLockId } from "../../platform/outbox/outbox.constant.ts"
import type { ChangeSchema, RowSchema } from "../../platform/outbox/outbox.schema.ts"
import { Outbox } from "../../platform/outbox/outbox.service.ts"
import { getMove } from "./shapes.pure.ts"

interface ActiveShape {
  readonly shape: Shape.Any
  readonly path: string
  readonly matches: (row: typeof RowSchema.Type) => boolean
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
  }
>()("@warp/server/shapes") {
  static readonly layer = (config: {
    readonly shapes: ReadonlyArray<Shape.Any>
    readonly streamsUrl: string
    readonly publicStreamsUrl?: string | undefined
  }) =>
    Layer.effect(
      Shapes,
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        const outbox = yield* Outbox
        const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk)
        const byName = new Map(config.shapes.map((s) => [s.name, s]))
        const active = new Map<string, ActiveShape>()
        const lock = yield* Semaphore.make(1)
        const publicUrl = config.publicStreamsUrl ?? config.streamsUrl
        const epoch = crypto.randomUUID().slice(0, 8)

        const send = (
          request: HttpClientRequest.HttpClientRequest,
          messages: ReadonlyArray<typeof ShapeMessageSchema.Type>
        ) => http.execute(HttpClientRequest.bodyJsonUnsafe(request, messages)).pipe(Effect.scoped)

        const append = (path: string, messages: ReadonlyArray<typeof ShapeMessageSchema.Type>) =>
          Match.value(messages.length).pipe(
            Match.when(0, () => Effect.void),
            Match.orElse(() => send(HttpClientRequest.post(`${config.streamsUrl}${path}`), messages))
          )

        const create = Effect.fnUntraced(function* (shape: Shape.Any, params: typeof ParamsSchema.Type) {
          const { hash, where } = Shape.makeInstance(shape, params)
          const existing = active.get(hash)
          if (existing) {
            return existing
          }
          const table = shape.table["~table"]
          const path = `/shapes/${table.name}/${hash}-${epoch}`
          const keep = mapExprToPredicate({ expr: where })
          const decode = Schema.decodeUnknownEffect(shape.row)
          const encode = Schema.encodeEffect(shape.row)
          const toWire = (row: typeof RowSchema.Type) =>
            decode(row).pipe(Effect.flatMap(encode)) as Effect.Effect<unknown, Schema.SchemaError>

          const { position, rows } = yield* Effect.gen(function* () {
            yield* sql`SELECT pg_advisory_xact_lock(${outboxLockId})`
            const [latest] = yield* sql<{ readonly p: string }>`SELECT coalesce(max(id), 0) AS p FROM warp_changes`
            const found = yield* sql<{ readonly row: typeof RowSchema.Type }>`
              SELECT to_jsonb(${sql(table.name)}) AS row FROM ${sql(table.name)}
              WHERE ${mapExprToFragment({ expr: where, sql })}`
            return { position: Number(latest?.p ?? 0), rows: found.map((r) => r.row) }
          }).pipe(sql.withTransaction)

          const snapshot: Array<typeof ShapeMessageSchema.Type> = []
          for (const row of rows) {
            snapshot.push({ _tag: "insert", key: String(row[table.primaryKey]), value: yield* toWire(row), txid: null })
          }
          snapshot.push({ _tag: "control", control: "snapshot-end" })
          yield* send(HttpClientRequest.put(`${config.streamsUrl}${path}`), snapshot)

          const entry: ActiveShape = { shape, path, matches: (row) => keep({ [table.name]: row }), toWire, position }
          active.set(hash, entry)
          return entry
        })

        const resolve = Effect.fn("Shapes.resolve")(function* (name: string, rawParams: unknown) {
          const shape = byName.get(name)
          if (!shape) {
            return yield* new ShapeNotFound({ name })
          }
          const params = yield* (
            Schema.decodeUnknownEffect(shape.params)(rawParams).pipe(
              Effect.flatMap(Schema.encodeEffect(shape.params))
            ) as Effect.Effect<typeof ParamsSchema.Type, Schema.SchemaError>
          ).pipe(Effect.mapError((e) => new MutationRejected({ reason: e.message })))
          const entry = yield* lock
            .withPermits(1)(create(shape, params))
            .pipe(
              Effect.catchTag("SchemaError", (e) => Effect.fail(new MutationRejected({ reason: e.message }))),
              Effect.orDie
            )
          return { streamUrl: `${publicUrl}${entry.path}`, generation: 1 }
        })

        const messageFor = Effect.fnUntraced(function* (
          entry: ActiveShape,
          change: typeof ChangeSchema.Type
        ): Effect.fn.Return<typeof ShapeMessageSchema.Type | undefined, Schema.SchemaError> {
          if (change.tbl !== entry.shape.table["~table"].name) {
            return undefined
          }
          const move = getMove({
            before: change.old !== null && entry.matches(change.old),
            after: change.new !== null && entry.matches(change.new)
          })
          const key = String((change.new ?? change.old ?? {})[entry.shape.table["~table"].primaryKey])
          switch (move) {
            case "skip":
              return undefined
            case "delete":
              return { _tag: "delete", key, txid: change.txid }
            case "insert":
            case "update":
              return { _tag: move, key, value: yield* entry.toWire(change.new ?? {}), txid: change.txid }
          }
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
          for (const entry of active.values()) {
            const messages: Array<typeof ShapeMessageSchema.Type> = []
            for (const change of changes) {
              if (change.id <= entry.position) {
                continue
              }
              const m = yield* messageFor(entry, change)
              if (m) {
                messages.push(m)
              }
            }
            yield* append(entry.path, messages)
            entry.position = last.id
          }
        })

        yield* lock
          .withPermits(1)(fanOutOnce)
          .pipe(
            Effect.catchCause((cause) => Effect.logWarning("fan-out failed, retrying", cause)),
            Effect.repeat(Schedule.spaced("20 millis")),
            Effect.forkScoped
          )

        return Shapes.of({ resolve })
      })
    )
}
