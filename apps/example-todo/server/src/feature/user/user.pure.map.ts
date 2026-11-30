import type { UserSchema } from "@warp/example-todo-shared/domain-schema"
import type { MapUserRecordToUserInputSchema } from "./user.schema.ts"

export const mapUserRecordToUser = ({
  userRecord
}: typeof MapUserRecordToUserInputSchema.Type): typeof UserSchema.Type => ({
  id: userRecord.id,
  orgId: userRecord.orgId,
  name: userRecord.name
})
