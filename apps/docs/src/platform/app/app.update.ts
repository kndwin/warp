import { Command, Router } from "@effect/ui"
import { Match } from "effect"
import {
  getMode,
  getOtherMode,
  getStack,
  getStackSearch,
  getStackWithDatabase,
  getStackWithQuery
} from "../look/look.pure.ts"
import { ClearCopiedPageCommand, CopyPageCommand } from "./app.command.ts"
import type { AppDef } from "./app.component.ts"
import { getPageMarkdown } from "./app.pure.ts"
import { AppRoute } from "./app.route.ts"

export const update = (def: typeof AppDef) =>
  def.update({
    ChangedRoute: ($, { route }) => $.evolve({ route, menu: false }),
    ChangedSystemMode: ($, { mode }) => $.evolve({ system: mode }),
    PressedMenu: ($) => $.evolve({ menu: !$.model.menu }),
    ChangedStackMenu: ($, { menu, open }) =>
      $.evolve({
        stackMenu: Match.value(open || $.model.stackMenu !== menu).pipe(
          Match.when(true, () =>
            Match.value(open).pipe(
              Match.when(true, () => menu),
              Match.orElse(() => $.model.stackMenu)
            )
          ),
          Match.orElse(() => "")
        )
      }),
    PickedClient: ($, { client }) =>
      $.evolve({ stackMenu: "" }).run(
        Router.patchSearch(AppRoute, $.model.route, {
          client: Match.value(client).pipe(
            Match.when("effect-ui", () => undefined),
            Match.orElse(() => client)
          )
        }).pipe(Command.asNoop)
      ),
    PickedQuery: ($, { query }) =>
      $.evolve({ stackMenu: "" }).run(
        Router.patchSearch(
          AppRoute,
          $.model.route,
          getStackSearch({ stack: getStackWithQuery({ stack: getStack({ search: $.model.route.search }), query }) })
        ).pipe(Command.asNoop)
      ),
    PickedDatabase: ($, { database }) =>
      $.evolve({ stackMenu: "" }).run(
        Router.patchSearch(
          AppRoute,
          $.model.route,
          getStackSearch({
            stack: getStackWithDatabase({ stack: getStack({ search: $.model.route.search }), database })
          })
        ).pipe(Command.asNoop)
      ),
    PressedCopyPage: ($) =>
      Match.value(getPageMarkdown({ route: $.model.route })).pipe(
        Match.when(undefined, () => $.model),
        Match.orElse((text) => $.run(CopyPageCommand.make({ text })))
      ),
    CopiedPage: ($) => $.evolve({ copied: true }).run(ClearCopiedPageCommand.make({})),
    CopyPageFailed: ($) => $.model,
    ClearedCopiedPage: ($) => $.evolve({ copied: false }),
    PressedMode: ($) => {
      const next = getOtherMode({ mode: getMode({ chosen: $.model.route.search.mode, system: $.model.system }) })
      return $.run(
        Router.patchSearch(AppRoute, $.model.route, {
          mode: Match.value(next === $.model.system).pipe(
            Match.when(true, () => undefined),
            Match.orElse(() => next)
          )
        }).pipe(Command.asNoop)
      )
    }
  })
