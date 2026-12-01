import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ServerReyloApiRoute = Route.make("/reference/server-reylo", { search: LookSearchSchema.fields })
