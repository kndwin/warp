import type { IsForStackInputSchema } from "./content.schema.ts"

export const isForStack = ({ item, stack }: typeof IsForStackInputSchema.Type) =>
  (item.client === undefined || item.client === stack.client) &&
  (item.query === undefined || item.query === stack.query) &&
  (item.database === undefined || item.database === stack.database)
