import { Router } from "@effect/ui"
import type { AppDef } from "./app.component.ts"
import { AppRoute } from "./app.route.ts"
import { AppMessageSchema } from "./app.schema.ts"

export const subscriptions = (def: typeof AppDef) =>
  def.subscriptions(({ model }) => [
    Router.subscription(AppRoute, model.route, (route) => AppMessageSchema.ChangedRoute({ route }))
  ])
