import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const CollectionsRoute = Route.make("/guide/collections", { search: LookSearchSchema.fields })
