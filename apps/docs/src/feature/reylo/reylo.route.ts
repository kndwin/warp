import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ReyloRoute = Route.make("/servers/reylo", { search: LookSearchSchema.fields })
