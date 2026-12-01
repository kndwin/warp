import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const EffectQbRoute = Route.make("/integrations/effect-qb", { search: LookSearchSchema.fields })
