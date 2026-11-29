import { Match } from "effect"
import type { GetMoveInput, Move } from "./shapes.schema.ts"

export const getMove = ({ before, after }: GetMoveInput): Move =>
  Match.value({ before, after }).pipe(
    Match.when({ before: false, after: true }, (): Move => "insert"),
    Match.when({ before: true, after: true }, (): Move => "update"),
    Match.when({ before: true, after: false }, (): Move => "delete"),
    Match.orElse((): Move => "skip")
  )
