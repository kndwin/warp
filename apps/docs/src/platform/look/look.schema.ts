import { Effect, Schema } from "effect"

export const ModeSchema = Schema.Literals(["light", "dark"])

export const LookSearchSchema = Schema.Struct({
  mode: ModeSchema.pipe(Schema.withDecodingDefaultKey(Effect.succeed("light" as const)))
})
