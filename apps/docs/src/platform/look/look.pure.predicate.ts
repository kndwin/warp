import { databasesByQuery } from "./look.constant.ts"
import type { SupportsInputSchema } from "./look.schema.ts"

export const isSupported = ({ query, database }: typeof SupportsInputSchema.Type) =>
  (databasesByQuery[query] as ReadonlyArray<string>).includes(database)
