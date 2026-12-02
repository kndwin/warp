import { Subscription } from "@effect/ui"
import { Match, Stream } from "effect"
import type { SyncDemoDef } from "./sync-demo.component.ts"
import { syncDemoTick } from "./sync-demo.constant.ts"
import { SyncDemoMessageSchema } from "./sync-demo.schema.ts"

const ticks = Stream.tick(syncDemoTick).pipe(
  Stream.drop(1),
  Stream.map(() => SyncDemoMessageSchema.Ticked())
)

export const subscriptions = (def: typeof SyncDemoDef) =>
  def.subscriptions(({ model }) =>
    Match.value(model.playing).pipe(
      Match.when(true, () => [Subscription.make("sync-demo-tick", ticks)]),
      Match.orElse(() => [])
    )
  )
