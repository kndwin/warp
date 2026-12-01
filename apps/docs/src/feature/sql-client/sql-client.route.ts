import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const SqlClientRoute = Route.make("/integrations/sql-client", { search: LookSearchSchema.fields })
