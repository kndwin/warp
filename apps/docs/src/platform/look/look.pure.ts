import { Match } from "effect"
import type { GetModeInputSchema, GetOtherModeInputSchema, GetStackInputSchema, StackSchema } from "./look.schema.ts"

export const getMode = ({ chosen, system }: typeof GetModeInputSchema.Type) =>
  Match.value(chosen).pipe(
    Match.when(undefined, () => system),
    Match.orElse((mode) => mode)
  )

export const getOtherMode = ({ mode }: typeof GetOtherModeInputSchema.Type) =>
  Match.value(mode).pipe(
    Match.when("light", () => "dark" as const),
    Match.orElse(() => "light" as const)
  )

export const getStack = ({ search }: typeof GetStackInputSchema.Type): typeof StackSchema.Type => ({
  client: search.client ?? "effect-ui",
  server: search.server ?? "sql"
})
