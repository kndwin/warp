/**
 * A collection synced from a shape's durable stream.
 *
 * Writes go to POST /mutations and settle when the stream delivers a
 * change carrying the same txid: the synced row then holds the truth and
 * the pending entry is dropped in the same publish, so nothing flickers.
 */
import { Deferred, Effect, Schedule, Schema, Stream, SubscriptionRef } from "effect"
import type { Scope } from "effect"
import type { HttpClient } from "effect/http"
import { type Mutation, ShapeMessage } from "../schema/Protocol.ts"
import type * as Shape from "../schema/Shape.ts"
import type * as Table from "../schema/Table.ts"
import { type Collection, makeCore, MutationFailed } from "./Collection.ts"
import * as DurableStream from "./DurableStream.ts"
import { WarpClient } from "./WarpClient.ts"

export interface Options {
  /** How long a write may wait for its change to come back. */
  readonly settleTimeout?: number
}

type Create<S extends Shape.Any> = S["table"]["model"]["jsonCreate"]["Type"]

export const make = <S extends Shape.Any>(
  shape: S,
  params: Shape.Params<S>,
  options?: Options
): Effect.Effect<
  Collection<Shape.Row<S>, Create<S>, Partial<Shape.Row<S>>>,
  never,
  WarpClient | HttpClient.HttpClient | Scope.Scope
> =>
  Effect.gen(function*() {
    type Row = Shape.Row<S>
    const { api } = yield* WarpClient
    const core = yield* makeCore<Row>()
    const table: Table.Any = shape.table
    const pk = table.primaryKey as keyof Row & string
    const decodeRow = Schema.decodeUnknownEffect(shape.row) as (u: unknown) => Effect.Effect<Row, Schema.SchemaError>
    const decodeMessage = Schema.decodeUnknownEffect(ShapeMessage)

    // txids seen on the stream, and writes waiting for theirs. A change can
    // arrive before the POST that caused it returns, so both are needed.
    const seen = new Set<string>()
    const waiting = new Map<string, Deferred.Deferred<void>>()

    const applyBatch = (batch: DurableStream.Batch) =>
      Effect.gen(function*() {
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

    const payload = (yield* (Schema.encodeEffect(shape.params)(params) as Effect.Effect<unknown, Schema.SchemaError>).pipe(
      Effect.orDie
    )) as Record<string, unknown>
    const { streamUrl } = yield* api.warp.resolveShape({ params: { name: shape.name }, payload }).pipe(Effect.orDie)

    // Resume from the last applied offset after a failure, not from the start.
    // (A persistent store would save this offset with the rows it produced.)
    let offset = "-1"
    yield* Stream.suspend(() => DurableStream.read(streamUrl, { offset })).pipe(
      Stream.runForEach((batch) => Effect.tap(applyBatch(batch), () => Effect.sync(() => (offset = batch.offset)))),
      Effect.tapError(() => SubscriptionRef.set(core.status, "error")),
      Effect.retry(Schedule.spaced("200 millis")),
      Effect.forkScoped
    )

    const write = (key: string, mutation: Mutation, apply: (row: Row | undefined) => Row | undefined) =>
      Effect.gen(function*() {
        const p = yield* core.addPending(key, apply)
        const result = yield* api.warp.mutate({ payload: { mutations: [mutation] } }).pipe(
          Effect.mapError((e) => new MutationFailed({ reason: "reason" in e ? String(e.reason) : e.message }))
        )
        p.txid = result.txid
        if (seen.has(result.txid)) return yield* core.dropPending(p) // already settled
        const d = yield* Deferred.make<void>()
        waiting.set(result.txid, d)
        yield* Deferred.await(d).pipe(
          Effect.timeoutOrElse({
            duration: options?.settleTimeout ?? 10_000,
            orElse: () => Effect.fail(new MutationFailed({ reason: `no change for txid ${result.txid}` }))
          }),
          Effect.ensuring(Effect.sync(() => waiting.delete(result.txid)))
        )
      }).pipe(
        // Any failure rolls the optimistic write back.
        Effect.tapError(() => Effect.suspend(() => {
          const p = core.pending().find((x) => x.key === key && x.apply === apply)
          return p ? core.dropPending(p) : Effect.void
        }))
      )

    const project = (value: Record<string, unknown>) =>
      Object.fromEntries(shape.columns.map((c: string) => [c, value[c]])) as Row

    return {
      status: core.status,
      rows: core.rows,
      get: core.get,
      insert: (value) => {
        const key = String((value as Record<string, unknown>)[pk])
        const local = project(value as Record<string, unknown>)
        return write(key, { _tag: "insert", table: table.name, value }, () => local)
      },
      update: (key, patch) =>
        write(key, { _tag: "update", table: table.name, key, patch }, (row) => row && { ...row, ...patch }),
      delete: (key) => write(key, { _tag: "delete", table: table.name, key }, () => undefined)
    }
  })
