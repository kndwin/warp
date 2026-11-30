import { type MutationResultSchema, MutationRejected, type MutationSchema } from "@warp/schema/protocol-schema"
import type * as Table from "@warp/schema/table"
import { Context, Effect, Layer, Schema } from "effect"
import { SqlClient, SqlModel } from "effect/sql"
import * as Write from "../../platform/write/write.make.ts"
import { mapErrorToRejection } from "./mutations.pure.map.ts"

export class Mutations extends Context.Service<
  Mutations,
  {
    readonly apply: (
      mutations: ReadonlyArray<typeof MutationSchema.Type>
    ) => Effect.Effect<typeof MutationResultSchema.Type, MutationRejected>
  }
>()("@warp/server/mutations") {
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

        const one = (m: typeof MutationSchema.Type) =>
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

        const apply = (mutations: ReadonlyArray<typeof MutationSchema.Type>) =>
          Write.make(Effect.forEach(mutations, one, { discard: true })).pipe(
            Effect.map(({ txid }) => ({ txid })),
            Effect.provideService(SqlClient.SqlClient, sql),
            Effect.mapError((error) => mapErrorToRejection({ error }))
          )

        return Mutations.of({ apply })
      })
    )
}
