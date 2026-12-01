import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ExamplesRoute = Route.make("/examples", { search: LookSearchSchema.fields })
