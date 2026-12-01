import type { IsForStackInputSchema } from "./content.schema.ts"

export const isForStack = ({ item, stack }: typeof IsForStackInputSchema.Type) =>
  (item.client === undefined || item.client === stack.client) &&
  (item.server === undefined || item.server === stack.server)
