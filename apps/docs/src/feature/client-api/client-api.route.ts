import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ClientApiRoute = Route.make("/reference/client", { search: LookSearchSchema.fields })
