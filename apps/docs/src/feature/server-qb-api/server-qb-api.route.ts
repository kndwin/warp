import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ServerQbApiRoute = Route.make("/reference/server-qb", { search: LookSearchSchema.fields })
