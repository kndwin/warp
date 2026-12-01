import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { ModeSchema } from "../look/look.schema.ts"
import { AppRoute } from "./app.route.ts"

export const AppPropsSchema = Schema.Struct({ route: AppRoute, initialSystem: ModeSchema })

export const AppModelSchema = Schema.Struct({ route: AppRoute, menu: Schema.Boolean, system: ModeSchema })

export const AppMessageSchema = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  PressedMode: {},
  ChangedSystemMode: { mode: ModeSchema },
  PressedMenu: {}
})
