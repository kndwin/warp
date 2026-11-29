import { type Mutation, ShapeMessageSchema } from "@warp/schema/ProtocolSchema"
import type * as Shape from "@warp/schema/Shape"
import type * as Table from "@warp/schema/Table"
import { Deferred, Effect, Match, Predicate, Schedule, Schema, Stream, SubscriptionRef } from "effect"
import type { Scope } from "effect"
import type { HttpClient } from "effect/http"
import * as CollectionCore from "../../platform/collection/collection.make.ts"
import type { Collection } from "../../platform/collection/collection.make.ts"
import { MutationFailed } from "../../platform/collection/collection.schema.ts"
import * as DurableStream from "../../platform/durable-stream/durable-stream.make.ts"
import type { Batch } from "../../platform/durable-stream/durable-stream.schema.ts"
import { WarpClient } from "../../platform/warp-client/warp-client.service.ts"

type Create<S extends Shape.Any> = S["table"]["model"]["jsonCreate"]["Type"]

const reasonOf = (e: unknown) =>
  Match.value(e).pipe(
    Match.when(
      (u: unknown) => Predicate.hasProperty(u, "reason"),
      (u) => String((u as { readonly reason: unknown }).reason)
    ),
    Match.orElse((u) => String((u as { readonly message?: unknown }).message))
  )

export const make = <S extends Shape.Any>(
  shape: S,
  params: Shape.Params<S>,
  options?: { readonly settleTimeout?: number }
): Effect.Effect<
  Collection<Shape.Row<S>, Create<S>, Partial<Shape.Row<S>>>,
  never,
  WarpClient | HttpClient.HttpClient | Scope.Scope
> =>
  Effect.gen(function* () {
    type Row = Shape.Row<S>
    const { api } = yield* WarpClient
    const core = yield* CollectionCore.make<Row>()
    const table: Table.Any = shape.table
    const decodeRow = Schema.decodeUnknownEffect(shape.row) as (u: unknown) => Effect.Effect<Row, Schema.SchemaError>
    const decodeMessage = Schema.decodeUnknownEffect(ShapeMessageSchema)
    const seen = new Set<string>()
    const waiting = new Map<string, Deferred.Deferred<void>>()

    const applyBatch = (batch: Batch) =>
      Effect.gen(function* () {
        const upserts: Array<readonly [string, Row]> = []
        const deletes: Array<string> = []
        const txids = new Set<string>()
        for (const raw of batch.messages) {
          const m = yield* decodeMessage(raw)
          switch (m._tag) {
            case "insert":
            case "update":
              upserts.push([m.key, yield* decodeRow(m.value)])
              if (m.txid) txids.add(m.txid)
              break
            case "delete":
              deletes.push(m.key)
              txids.add(m.txid)
              break
            case "control":
              break
          }
        }
        yield* core.applySynced({ upserts, deletes }, (p) => p.txid !== undefined && txids.has(p.txid))
        for (const txid of txids) {
          seen.add(txid)
          const d = waiting.get(txid)
          if (d) yield* Deferred.succeed(d, undefined)
        }
        if (batch.upToDate) yield* SubscriptionRef.set(core.status, "ready")
      })

    const payload = (yield* (
      Schema.encodeEffect(shape.params)(params) as Effect.Effect<unknown, Schema.SchemaError>
    ).pipe(Effect.orDie)) as Record<string, unknown>
    const { streamUrl } = yield* api.warp.resolveShape({ params: { name: shape.name }, payload }).pipe(Effect.orDie)

    let offset = "-1"
    yield* Stream.suspend(() => DurableStream.make(streamUrl, { offset })).pipe(
      Stream.runForEach((batch) => Effect.tap(applyBatch(batch), () => Effect.sync(() => (offset = batch.offset)))),
      Effect.tapError(() => SubscriptionRef.set(core.status, "error")),
      Effect.retry(Schedule.spaced("200 millis")),
      Effect.forkScoped
    )

    const awaitTxid = (txid: string) =>
      Effect.gen(function* () {
        const d = yield* Deferred.make<void>()
        waiting.set(txid, d)
        yield* Deferred.await(d).pipe(
          Effect.timeoutOrElse({
            duration: options?.settleTimeout ?? 10_000,
            orElse: () => Effect.fail(new MutationFailed({ reason: `no change for txid ${txid}` }))
          }),
          Effect.ensuring(Effect.sync(() => waiting.delete(txid)))
        )
      })

    const write = (key: string, mutation: Mutation, apply: (row: Row | undefined) => Row | undefined) =>
      Effect.gen(function* () {
        const p = yield* core.addPending(key, apply)
        const result = yield* api.warp
          .mutate({ payload: { mutations: [mutation] } })
          .pipe(Effect.mapError((e) => new MutationFailed({ reason: reasonOf(e) })))
        p.txid = result.txid
        if (seen.has(result.txid)) return yield* core.dropPending(p)
        yield* awaitTxid(result.txid)
      }).pipe(Effect.tapError(() => core.dropPendingFor(key, apply)))

    const project = (value: Record<string, unknown>) =>
      Object.fromEntries(shape.columns.map((c: string) => [c, value[c]])) as Row

    return {
      status: core.status,
      rows: core.rows,
      get: core.get,
      insert: (value) => {
        const record = value as Record<string, unknown>
        const local = project(record)
        return write(String(record[table.primaryKey]), { _tag: "insert", table: table.name, value }, () => local)
      },
      update: (key, patch) =>
        write(key, { _tag: "update", table: table.name, key, patch }, (row) => {
          if (row === undefined) return undefined
          return { ...row, ...patch }
        }),
      delete: (key) => write(key, { _tag: "delete", table: table.name, key }, () => undefined)
    }
  })
