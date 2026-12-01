import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ServerApiRoute = Route.make("/reference/server", { search: LookSearchSchema.fields })
