import type { MutationRejected } from "@warp/schema/protocol-schema"
import type * as Shape from "@warp/schema/shape"
import type { Effect } from "effect"
import type { SqlError } from "effect/sql"
import type { RowSchema } from "../change-feed/change-feed.schema.ts"

export interface Writes<S extends Shape.Any> {
  readonly insert: (row: Shape.Row<S>) => Effect.Effect<void, SqlError.SqlError | MutationRejected>
  readonly update: (
    key: string,
    patch: Partial<Shape.Row<S>>
  ) => Effect.Effect<void, SqlError.SqlError | MutationRejected>
  readonly delete: (key: string) => Effect.Effect<void, SqlError.SqlError | MutationRejected>
}

export interface ShapeSource<S extends Shape.Any = Shape.Any> {
  readonly shape: S
  readonly table: string
  readonly snapshot: (params: Shape.Params<S>) => Effect.Effect<ReadonlyArray<typeof RowSchema.Type>, SqlError.SqlError>
  readonly matches: (
    params: Shape.Params<S>,
    rows: ReadonlyArray<typeof RowSchema.Type>
  ) => Effect.Effect<ReadonlyArray<boolean>, SqlError.SqlError>
  readonly writes?: Writes<S>
}

export const make = <S extends Shape.Any>(source: ShapeSource<S>): ShapeSource<S> => source
