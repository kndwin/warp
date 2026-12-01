import { Schema } from "effect"

export const ModeSchema = Schema.Literals(["light", "dark"])

export const ClientSchema = Schema.Literals(["effect-ui", "react"])

export const ServerSchema = Schema.Literals(["sql", "qb", "reylo"])

export const LookSearchSchema = Schema.Struct({
  mode: Schema.optionalKey(ModeSchema),
  client: Schema.optionalKey(ClientSchema),
  server: Schema.optionalKey(ServerSchema)
})

export const StackSchema = Schema.Struct({ client: ClientSchema, server: ServerSchema })

export const GetOtherModeInputSchema = Schema.Struct({ mode: ModeSchema })

export const GetModeInputSchema = Schema.Struct({ chosen: Schema.optional(ModeSchema), system: ModeSchema })

export const GetStackInputSchema = Schema.Struct({ search: LookSearchSchema })
