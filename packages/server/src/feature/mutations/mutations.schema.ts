import { Schema } from "effect"

export const MapErrorToRejectionInputSchema = Schema.Struct({ error: Schema.Unknown })
