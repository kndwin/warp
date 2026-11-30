import { Schema } from "effect"
import { RowSchema } from "../change-feed/change-feed.schema.ts"

export const MapRowToStoredInputSchema = Schema.Struct({ row: RowSchema })

export const MapStoredToRowInputSchema = Schema.Struct({ row: RowSchema, booleans: Schema.Array(Schema.String) })
