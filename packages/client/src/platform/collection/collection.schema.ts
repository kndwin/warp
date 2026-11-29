import { Schema } from "effect"

export const StatusSchema = Schema.Literals(["loading", "cached", "ready", "error"])
export type Status = typeof StatusSchema.Type

export class MutationFailed extends Schema.TaggedError<MutationFailed>()("MutationFailed", {
  reason: Schema.String
}) {}
