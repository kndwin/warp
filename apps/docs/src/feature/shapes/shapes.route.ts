import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ShapesRoute = Route.make("/guide/shapes", { search: LookSearchSchema.fields })
