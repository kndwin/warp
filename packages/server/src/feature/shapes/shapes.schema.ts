import { Schema } from "effect"

export const MoveSchema = Schema.Literals(["insert", "update", "delete", "skip"])

export const GetMoveInputSchema = Schema.Struct({ before: Schema.Boolean, after: Schema.Boolean })
