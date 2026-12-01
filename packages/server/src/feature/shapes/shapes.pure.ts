import { Match } from "effect"
import type { GetMoveInputSchema, MoveSchema } from "./shapes.schema.ts"

export const getMove = ({ before, after }: typeof GetMoveInputSchema.Type): typeof MoveSchema.Type =>
  Match.value({ before, after }).pipe(
    Match.when({ before: false, after: true }, (): typeof MoveSchema.Type => "insert"),
    Match.when({ before: true, after: true }, (): typeof MoveSchema.Type => "update"),
    Match.when({ before: true, after: false }, (): typeof MoveSchema.Type => "delete"),
    Match.orElse((): typeof MoveSchema.Type => "skip")
  )
