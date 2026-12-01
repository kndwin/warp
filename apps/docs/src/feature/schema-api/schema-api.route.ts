import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const SchemaApiRoute = Route.make("/reference/schema", { search: LookSearchSchema.fields })
