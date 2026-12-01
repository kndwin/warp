import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ChangeFeedsRoute = Route.make("/guide/change-feeds", { search: LookSearchSchema.fields })
