import { type MutationResultSchema, MutationRejected, type MutationSchema } from "@warp/schema/protocol-schema"
import type * as Table from "@warp/schema/table"
import { Context, Effect, Layer, Schema } from "effect"
import { SqlClient } from "effect/sql"
import * as Repository from "../../platform/repository/repository.make.ts"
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
        const repos = new Map<string, any>()
        for (const table of tables) {
          const repository: Effect.Effect<any, never, SqlClient.SqlClient> = Repository.make(table)
          repos.set(table["~table"].name, yield* repository)
        }

        const one = (m: typeof MutationSchema.Type) =>
          Effect.gen(function* () {
            const entry = repos.get(m.table)
            if (!entry) {
              return yield* new MutationRejected({ reason: `unknown table ${m.table}` })
            }
            const repo = entry
            const { model, primaryKey } = repo.table
            switch (m._tag) {
              case "insert": {
                const value = yield* Schema.decodeUnknownEffect(model.jsonCreate)(m.value)
                yield* repo.insertVoid(yield* model.insert.makeEffect(value))
                return
              }
              case "update": {
                const current = yield* repo.findById(m.key)
                const json = yield* Schema.encodeEffect(model.json)(current)
                const merged = { ...json, ...(m.patch as object), [primaryKey]: m.key }
                const value = yield* Schema.decodeUnknownEffect(model.jsonUpdate)(merged)
                yield* repo.updateVoid(yield* model.update.makeEffect({ ...value, [primaryKey]: m.key }))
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
