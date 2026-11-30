import { Effect } from "effect"
import { SqlClient } from "effect/sql"

export interface StandardQuery<Input, Output> {
  readonly "~standard": {
    readonly types?: { readonly input: Input; readonly output: Output } | undefined
    readonly query: {
      readonly text: string
      readonly encode: (input: unknown) => ReadonlyArray<unknown>
      readonly output: (rows: ReadonlyArray<{ readonly [column: string]: unknown }>) => Output
    }
  }
}

export type InputOf<Q> = Q extends StandardQuery<infer Input, any> ? Input : never
export type OutputOf<Q> = Q extends StandardQuery<any, infer Output> ? Output : never

export const make = () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const rows = <Q extends StandardQuery<any, any>>(query: Q, input: InputOf<Q>) =>
      sql.unsafe<{ readonly [column: string]: unknown }>(query["~standard"].query.text, [
        ...query["~standard"].query.encode(input)
      ])
    const run = <Q extends StandardQuery<any, any>>(query: Q, input: InputOf<Q>) =>
      rows(query, input).pipe(Effect.map((result): OutputOf<Q> => query["~standard"].query.output(result)))
    return { sql, rows, run }
  })
