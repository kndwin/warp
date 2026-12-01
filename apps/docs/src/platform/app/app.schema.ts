import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { AppRoute } from "./app.route.ts"

export const AppPropsSchema = Schema.Struct({ route: AppRoute })

export const AppModelSchema = Schema.Struct({ route: AppRoute, menu: Schema.Boolean })

export const AppMessageSchema = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  PressedMode: {},
  PressedMenu: {}
})
