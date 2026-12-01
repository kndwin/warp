import { Command, Router } from "@effect/ui"
import { Match } from "effect"
import type { AppDef } from "./app.component.ts"
import { AppRoute } from "./app.route.ts"

export const update = (def: typeof AppDef) =>
  def.update({
    ChangedRoute: ($, { route }) => $.evolve({ route, menu: false }),
    PressedMenu: ($) => $.evolve({ menu: !$.model.menu }),
    PressedMode: ($) =>
      $.run(
        Router.patchSearch(AppRoute, $.model.route, {
          mode: Match.value($.model.route.search.mode).pipe(
            Match.when("light", () => "dark" as const),
            Match.orElse(() => "light" as const)
          )
        }).pipe(Command.asNoop)
      )
  })
