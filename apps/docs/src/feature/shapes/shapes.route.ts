import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ShapesRoute = Route.make("/shapes", { search: LookSearchSchema.fields })
