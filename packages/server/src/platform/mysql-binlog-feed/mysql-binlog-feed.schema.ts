import { Schema } from "effect"

export const BinlogConnectionSchema = Schema.Struct({
  host: Schema.String,
  port: Schema.Number,
  user: Schema.String,
  password: Schema.Redacted(Schema.String)
})
