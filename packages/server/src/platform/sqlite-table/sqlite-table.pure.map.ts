import type { RowSchema } from "../change-feed/change-feed.schema.ts"
import type { MapRowToSqliteInputSchema, MapSqliteToRowInputSchema } from "./sqlite-table.schema.ts"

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

export const mapRowToSqlite = ({ row }: typeof MapRowToSqliteInputSchema.Type): typeof RowSchema.Type =>
  Object.fromEntries(Object.entries(row).map(([name, value]) => [name, toStored(value)]))

export const mapSqliteToRow = ({ row, booleans }: typeof MapSqliteToRowInputSchema.Type): typeof RowSchema.Type =>
  Object.fromEntries(Object.entries(row).map(([name, value]) => [name, fromStored(booleans.includes(name), value)]))
