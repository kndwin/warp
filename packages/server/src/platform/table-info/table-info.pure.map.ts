import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import type { MapRowToStoredInputSchema, MapStoredToRowInputSchema } from "./table-info.schema.ts"

const toStored = (value: unknown) => {
  if (typeof value === "boolean") {
    return Number(value)
  }
  return value
}

const fromStored = (isBoolean: boolean, value: unknown) => {
  if (isBoolean && typeof value === "number") {
    return value !== 0
  }
  return value
}

export const mapRowToStored = ({ row }: typeof MapRowToStoredInputSchema.Type): typeof RowSchema.Type =>
  Object.fromEntries(Object.entries(row).map(([name, value]) => [name, toStored(value)]))

export const mapStoredToRow = ({ row, booleans }: typeof MapStoredToRowInputSchema.Type): typeof RowSchema.Type =>
  Object.fromEntries(Object.entries(row).map(([name, value]) => [name, fromStored(booleans.includes(name), value)]))
