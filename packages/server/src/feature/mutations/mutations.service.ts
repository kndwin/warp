import { type Mutation, MutationRejected, type MutationResult } from "@warp/schema/ProtocolSchema"
import type * as Table from "@warp/schema/Table"
import { Context, Effect, Layer, Match, Predicate, Schema } from "effect"
import { SqlClient, SqlModel } from "effect/sql"
import * as Write from "../../platform/write/write.make.ts"

const toRejection = (e: unknown): MutationRejected =>
  Match.value(e).pipe(
    Match.when(
      (u: unknown): u is MutationRejected => u instanceof MutationRejected,
      (rejected) => rejected
    ),
    Match.when(
      (u: unknown) => Predicate.isTagged(u, "NoSuchElementError"),
      () => new MutationRejected({ reason: "row not found" })
    ),
    Match.orElse((other) => new MutationRejected({ reason: String((other as { readonly message?: unknown }).message) }))
  )

export class Mutations extends Context.Service<
  Mutations,
  { readonly apply: (mutations: ReadonlyArray<Mutation>) => Effect.Effect<MutationResult, MutationRejected> }
>()("@warp/server/Mutations") {
  static readonly layer = (tables: ReadonlyArray<Table.Any>) =>
    Layer.effect(
      Mutations,
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient
        const repos = new Map<string, { readonly table: Table.Any; readonly repo: any }>()
        for (const table of tables) {
          const repo = yield* SqlModel.makeRepository(table.model, {
            tableName: table.name,
            idColumn: table.primaryKey,
            spanPrefix: `Warp.${table.name}`
          })
          repos.set(table.name, { table, repo })
        }

        const one = (m: Mutation) =>
          Effect.gen(function* () {
            const entry = repos.get(m.table)
            if (!entry) {
              return yield* new MutationRejected({ reason: `unknown table ${m.table}` })
            }
            const { repo, table } = entry
            const model = table.model
            switch (m._tag) {
              case "insert": {
                const value = yield* Schema.decodeUnknownEffect(model.jsonCreate)(m.value)
                yield* repo.insertVoid(yield* model.insert.makeEffect(value))
                return
              }
              case "update": {
                const current = yield* repo.findById(m.key)
                const json = yield* Schema.encodeEffect(model.json)(current)
                const merged = { ...json, ...(m.patch as object), [table.primaryKey]: m.key }
                const value = yield* Schema.decodeUnknownEffect(model.jsonUpdate)(merged)
                yield* repo.updateVoid(yield* model.update.makeEffect({ ...value, [table.primaryKey]: m.key }))
                return
              }
              case "delete":
                yield* repo.delete(m.key)
                return
            }
          }) as Effect.Effect<void, unknown>

        const apply = (mutations: ReadonlyArray<Mutation>) =>
          Write.make(Effect.forEach(mutations, one, { discard: true })).pipe(
            Effect.map(({ txid }) => ({ txid })),
            Effect.provideService(SqlClient.SqlClient, sql),
            Effect.mapError(toRejection)
          )

        return Mutations.of({ apply })
      })
    )
}
