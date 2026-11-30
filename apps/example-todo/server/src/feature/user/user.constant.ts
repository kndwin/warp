import * as Table from "@warp/schema/table"
import { UserRecord } from "./user.schema.ts"

export const UserTable = Table.make("users", UserRecord, { primaryKey: "id", filterable: ["orgId"] })
