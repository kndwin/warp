import type { SyncDemoDef } from "./sync-demo.component.ts"
import { getChangedState, getScriptedChange } from "./sync-demo.pure.ts"

export const update = (def: typeof SyncDemoDef) =>
  def.update({
    PressedChange: ($, { change }) => $.evolve({ ...getChangedState({ state: $.model, change }), playing: false }),
    PickedProject: ($, { projectId }) => $.evolve({ projectId, log: [] }),
    PressedPlay: ($) => $.evolve({ playing: !$.model.playing }),
    Ticked: ($) =>
      $.evolve({
        ...getChangedState({ state: $.model, change: getScriptedChange({ state: $.model, step: $.model.step }) }),
        step: $.model.step + 1
      })
  })
