import { Schema } from "effect"
import { Model } from "effect/schema"

export class UserRecord extends Model.Class<UserRecord>("UserRecord")({
  id: Schema.String,
  orgId: Schema.String,
  name: Schema.String,
  passwordHash: Model.Sensitive(Schema.String)
}) {}

export const MapUserRecordToUserInputSchema = Schema.Struct({ userRecord: UserRecord })
