import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ConceptsRoute = Route.make("/concepts", { search: LookSearchSchema.fields })
