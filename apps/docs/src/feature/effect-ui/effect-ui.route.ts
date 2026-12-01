import { Route } from "@effect/ui"
import { LookSearchSchema } from "../../platform/look/look.schema.ts"

export const EffectUiRoute = Route.make("/integrations/effect-ui", { search: LookSearchSchema.fields })
