import { Html } from "@effect/ui/html"
import { syncDemoState } from "./sync-demo.constant.ts"
import { SyncDemoMessageSchema, SyncDemoModelSchema, SyncDemoPropsSchema } from "./sync-demo.schema.ts"
import { subscriptions } from "./sync-demo.subscription.ts"
import { update } from "./sync-demo.update.ts"
import { view } from "./sync-demo.view.ts"

export const SyncDemoDef = Html.component({
  name: "SyncDemo",
  props: SyncDemoPropsSchema,
  model: SyncDemoModelSchema,
  message: SyncDemoMessageSchema
})

export const SyncDemo = SyncDemoDef.make({
  init: () => ({ ...syncDemoState, playing: true, step: 0 }),
  update: update(SyncDemoDef),
  subscriptions: subscriptions(SyncDemoDef),
  view: view(SyncDemoDef)
})
