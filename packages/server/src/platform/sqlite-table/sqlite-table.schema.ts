import { Schema } from "effect"
import { RowSchema } from "../change-feed/change-feed.schema.ts"

export const MapRowToSqliteInputSchema = Schema.Struct({ row: RowSchema })

export const MapSqliteToRowInputSchema = Schema.Struct({ row: RowSchema, booleans: Schema.Array(Schema.String) })
