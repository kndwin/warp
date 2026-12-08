import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import type { MapRowToStoredInputSchema, MapStoredToRowInputSchema } from "./table-info.schema.ts"

const getStored = ({ value }: { readonly value: unknown }) => {
  if (typeof value === "boolean") {
    return Number(value)
  }
  return value
}

const getRestored = ({ isBoolean, value }: { readonly isBoolean: boolean; readonly value: unknown }) => {
  if (isBoolean && typeof value === "number") {
    return value !== 0
  }
  return value
}

export const mapRowToStored = ({ row }: typeof MapRowToStoredInputSchema.Type): typeof RowSchema.Type =>
  Object.fromEntries(Object.entries(row).map(([name, value]) => [name, getStored({ value })]))

export const mapStoredToRow = ({ row, booleans }: typeof MapStoredToRowInputSchema.Type): typeof RowSchema.Type =>
  Object.fromEntries(
    Object.entries(row).map(([name, value]) => [name, getRestored({ isBoolean: booleans.includes(name), value })])
  )
