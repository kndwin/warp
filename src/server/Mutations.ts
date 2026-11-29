/**
 * POST /mutations: apply a batch in one transaction through plain `SqlModel`
 * repositories and return the transaction id. The outbox trigger records
 * the changes, so handlers don't touch the outbox at all.
 */
import { Context, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlModel } from "effect/sql"
import { type Mutation, MutationRejected } from "../schema/Protocol.ts"
import type * as Table from "../schema/Table.ts"

export class Mutations extends Context.Service<Mutations, {
  readonly apply: (mutations: ReadonlyArray<Mutation>) => Effect.Effect<{ readonly txid: string }, MutationRejected>
}>()("warp/server/Mutations") {}

const reject = (e: { readonly message: string }) => new MutationRejected({ reason: e.message })

export const layer = (tables: ReadonlyArray<Table.Any>) =>
  Layer.effect(
    Mutations,
    Effect.gen(function*() {
      const sql = yield* SqlClient.SqlClient
      const repos = new Map<string, { table: Table.Any; repo: any }>()
      for (const table of tables) {
        const repo = yield* SqlModel.makeRepository(table.model, {
          tableName: table.name,
          idColumn: table.primaryKey,
          spanPrefix: `Warp.${table.name}`
        })
        repos.set(table.name, { table, repo })
      }

      // Repositories are built per table at runtime, so their types are erased
      // here; inputs are still decoded with the table's Model variants.
      const one = (m: Mutation) =>
        (Effect.gen(function*() {
          const entry = repos.get(m.table)
          if (!entry) return yield* new MutationRejected({ reason: `unknown table ${m.table}` })
          const { repo, table } = entry
          const model = table.model
          switch (m._tag) {
            case "insert": {
              const value = yield* Schema.decodeUnknownEffect(model.jsonCreate)(m.value)
              const row = yield* model.insert.makeEffect(value)
              yield* repo.insertVoid(row)
              return
            }
            case "update": {
              // Patches are partial; merge onto the current row. The primary
              // key is immutable, so it is never taken from the patch.
              const current = yield* repo.findById(m.key)
              const json = yield* Schema.encodeEffect(model.json)(current)
              const merged = { ...json, ...(m.patch as object), [table.primaryKey]: m.key }
              const value = yield* Schema.decodeUnknownEffect(model.jsonUpdate)(merged)
              const row = yield* model.update.makeEffect({ ...value, [table.primaryKey]: m.key })
              yield* repo.updateVoid(row)
              return
            }
            case "delete":
              yield* repo.delete(m.key)
              return
          }
        }) as Effect.Effect<void, unknown>)

      const apply = (mutations: ReadonlyArray<Mutation>) =>
        Effect.gen(function*() {
          for (const m of mutations) yield* one(m)
          const [row] = yield* sql<{ txid: string }>`SELECT pg_current_xact_id()::text AS txid`
          return { txid: row!.txid }
        }).pipe(
          sql.withTransaction,
          Effect.mapError((e): MutationRejected => {
            if (e instanceof MutationRejected) return e
            const tag = (e as { _tag?: string })._tag
            if (tag === "NoSuchElementError") return new MutationRejected({ reason: "row not found" })
            return reject(e as { message: string })
          })
        )

      return Mutations.of({ apply })
    })
  )
