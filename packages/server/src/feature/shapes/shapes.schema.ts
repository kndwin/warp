import { Schema } from "effect"

export const MoveSchema = Schema.Literals(["insert", "update", "delete", "skip"])
export type Move = typeof MoveSchema.Type

export const GetMoveInputSchema = Schema.Struct({ before: Schema.Boolean, after: Schema.Boolean })
export type GetMoveInput = typeof GetMoveInputSchema.Type
