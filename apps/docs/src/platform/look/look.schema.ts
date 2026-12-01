import { Schema } from "effect"

export const ModeSchema = Schema.Literals(["light", "dark"])

export const ClientSchema = Schema.Literals(["effect-ui", "react"])

export const QuerySchema = Schema.Literals(["sql", "qb", "reylo"])

export const DatabaseSchema = Schema.Literals(["postgres", "mysql", "sqlite"])

export const LookSearchSchema = Schema.Struct({
  mode: Schema.optionalKey(ModeSchema),
  client: Schema.optionalKey(ClientSchema),
  query: Schema.optionalKey(QuerySchema),
  database: Schema.optionalKey(DatabaseSchema)
})

export const StackSchema = Schema.Struct({ client: ClientSchema, query: QuerySchema, database: DatabaseSchema })

export const GetOtherModeInputSchema = Schema.Struct({ mode: ModeSchema })

export const GetModeInputSchema = Schema.Struct({ chosen: Schema.optional(ModeSchema), system: ModeSchema })

export const GetStackInputSchema = Schema.Struct({ search: LookSearchSchema })

export const GetStackWithQueryInputSchema = Schema.Struct({ stack: StackSchema, query: QuerySchema })

export const GetStackWithDatabaseInputSchema = Schema.Struct({ stack: StackSchema, database: DatabaseSchema })

export const SupportsInputSchema = Schema.Struct({ query: QuerySchema, database: DatabaseSchema })

export const GetStackSearchInputSchema = Schema.Struct({ stack: StackSchema })
