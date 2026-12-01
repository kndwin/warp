import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const SqlClientRoute = Route.make("/servers/sql-client", { search: LookSearchSchema.fields })
