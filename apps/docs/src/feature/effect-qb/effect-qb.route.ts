import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const EffectQbRoute = Route.make("/servers/effect-qb", { search: LookSearchSchema.fields })
