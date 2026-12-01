import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const GetStartedRoute = Route.make("/get-started", { search: LookSearchSchema.fields })
