import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const ReactRoute = Route.make("/clients/react", { search: LookSearchSchema.fields })
