import { Schema } from "effect"

export class InvalidShape extends Schema.TaggedError<InvalidShape>()("InvalidShape", {
  shape: Schema.String,
  reason: Schema.String
}) {}
