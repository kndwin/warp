import { Head } from "@effect/ui"
import { type Html, HtmlHead } from "@effect/ui/html"
import { Match } from "effect"
import { ChangeFeedsPage } from "../../feature/change-feeds/change-feeds.view.ts"
import { CollectionsPage } from "../../feature/collections/collections.view.ts"
import { DesignNotesPage } from "../../feature/design-notes/design-notes.view.ts"
import { EffectQbPage } from "../../feature/effect-qb/effect-qb.view.ts"
import { EffectUiPage } from "../../feature/effect-ui/effect-ui.view.ts"
import { ExamplesPage } from "../../feature/examples/examples.view.ts"
import { GetStartedPage } from "../../feature/get-started/get-started.view.ts"
import { IntroductionPage } from "../../feature/introduction/introduction.view.ts"
import { ReactPage } from "../../feature/react/react.view.ts"
import { ReyloPage } from "../../feature/reylo/reylo.view.ts"
import { ShapesPage } from "../../feature/shapes/shapes.view.ts"
import { SqlClientPage } from "../../feature/sql-client/sql-client.view.ts"
import { Logo } from "../logo/logo.view.ts"
import { Button, ButtonLink } from "../ui/button.ts"
import { Layout, LayoutContent, LayoutHeader, LayoutPanel } from "../ui/layout.ts"
import { Section } from "../ui/section.ts"
import { HStack, VStack } from "../ui/stack.ts"
import { Text } from "../ui/text.ts"
import type { AppDef } from "./app.component.ts"
import { AppRoute } from "./app.route.ts"
import { AppMessageSchema, type AppModelSchema } from "./app.schema.ts"

const repository = "https://github.com/kndwin/warp"

const getPages = (model: typeof AppModelSchema.Type) => {
  const search = model.route.search
  return [
    { group: "Guide", tag: "Introduction", title: "Introduction", route: AppRoute.Introduction({ search }) },
    { group: "Guide", tag: "GetStarted", title: "Get started", route: AppRoute.GetStarted({ search }) },
    { group: "Guide", tag: "Examples", title: "Example app", route: AppRoute.Examples({ search }) },
    { group: "Core", tag: "Shapes", title: "Shapes", route: AppRoute.Shapes({ search }) },
    { group: "Core", tag: "Collections", title: "Collections", route: AppRoute.Collections({ search }) },
    { group: "Core", tag: "ChangeFeeds", title: "Change feeds", route: AppRoute.ChangeFeeds({ search }) },
    { group: "Clients", tag: "EffectUi", title: "effect-ui", route: AppRoute.EffectUi({ search }) },
    { group: "Clients", tag: "React", title: "React", route: AppRoute.React({ search }) },
    { group: "Servers", tag: "SqlClient", title: "effect/sql", route: AppRoute.SqlClient({ search }) },
    { group: "Servers", tag: "EffectQb", title: "effect-qb", route: AppRoute.EffectQb({ search }) },
    { group: "Servers", tag: "Reylo", title: "reylo", route: AppRoute.Reylo({ search }) },
    { group: "Reference", tag: "DesignNotes", title: "Design notes", route: AppRoute.DesignNotes({ search }) }
  ]
}

const getTitle = (model: typeof AppModelSchema.Type) =>
  Match.value(getPages(model).find((page) => page.tag === model.route._tag)).pipe(
    Match.when(undefined, () => "Not found · Warp"),
    Match.when({ tag: "Introduction" }, () => "Warp · an Effect-native sync engine"),
    Match.orElse((page) => `${page.title} · Warp`)
  )

const getCurrent = (current: boolean) =>
  Match.value(current).pipe(
    Match.when(true, () => "page"),
    Match.orElse(() => undefined)
  )

const Header = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type, onMode: Msg, onMenu: Msg) =>
  LayoutHeader(h.header).children(
    HStack(h.div, { gap: "1", align: "center" }).children(
      Button(h, {
        size: "1",
        tone: "ghost",
        class: "warp-menu-button",
        onPress: onMenu,
        label: "Pages",
        pressed: model.menu,
        children: Match.value(model.menu).pipe(
          Match.when(true, () => "✕"),
          Match.orElse(() => "☰")
        )
      }),
      ButtonLink(h.a.attr("href", AppRoute.print(AppRoute.Introduction({ search: model.route.search }))), {
        tone: "ghost"
      }).children(Logo(h, 20), Text(h.span, { weight: "semibold" }).children("warp"))
    ),
    HStack(h.div, { gap: "2", align: "center" }).children(
      ButtonLink(h.a.attr("href", repository), { tone: "ghost", size: "1" }).children("GitHub"),
      Button(h, {
        size: "1",
        onPress: onMode,
        label: Match.value(model.route.search.mode).pipe(
          Match.when("light", () => "Dark mode"),
          Match.orElse(() => "Light mode")
        ),
        children: Match.value(model.route.search.mode).pipe(
          Match.when("light", () => "☾"),
          Match.orElse(() => "☀")
        )
      })
    )
  )

const groups = ["Guide", "Core", "Clients", "Servers", "Reference"]

const Sidebar = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type) =>
  Section(h.div, { gap: "6", pad: "4" }).children(
    ...groups.map((group) =>
      VStack(h.div, { gap: "1" }).children(
        Text(h.div, { size: "1", weight: "semibold", tone: "muted", caps: true }).children(group),
        ...getPages(model)
          .filter((page) => page.group === group)
          .map((page) =>
            ButtonLink(
              h.a
                .attr("href", AppRoute.print(page.route))
                .attr("aria-current", getCurrent(page.tag === model.route._tag)),
              { tone: "ghost", size: "1", fill: true }
            ).children(page.title)
          )
      )
    )
  )

const Body = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type) => {
  const search = model.route.search
  return Match.value(model.route).pipe(
    Match.tagsExhaustive({
      Introduction: () =>
        IntroductionPage(h, {
          getStarted: AppRoute.print(AppRoute.GetStarted({ search })),
          examples: AppRoute.print(AppRoute.Examples({ search }))
        }),
      GetStarted: () => GetStartedPage(h),
      Examples: () => ExamplesPage(h),
      Shapes: () => ShapesPage(h),
      Collections: () => CollectionsPage(h),
      ChangeFeeds: () => ChangeFeedsPage(h),
      EffectUi: () => EffectUiPage(h),
      React: () => ReactPage(h),
      SqlClient: () => SqlClientPage(h),
      EffectQb: () => EffectQbPage(h),
      Reylo: () => ReyloPage(h),
      DesignNotes: () => DesignNotesPage(h),
      NotFound: () =>
        VStack(h.div, { gap: "2" }).children(
          Text(h.h1, { size: "6", weight: "semibold" }).children("Not found"),
          Text(h.p, { tone: "muted" }).children("There's no page here.")
        )
    })
  )
}

export const view = (def: typeof AppDef) =>
  def.view((h, model) =>
    Layout(h.div)
      .attr("data-theme", "brand")
      .attr("data-mode", model.route.search.mode)
      .children(
        Header(h, model, AppMessageSchema.PressedMode(), AppMessageSchema.PressedMenu()),
        LayoutPanel(h.nav, { side: "start", flush: true })
          .attr("aria-label", "Pages")
          .attr("data-sidebar", "")
          .attr("data-open", String(model.menu))
          .children(Sidebar(h, model)),
        LayoutContent(h.main).children(
          VStack(h.div, { gap: "8" })
            .attr("style", "max-width: 60rem; margin: 0 auto; padding: 32px 0 96px; width: 100%;")
            .children(Body(h, model))
        )
      )
  )

export const head = (_def: typeof AppDef) => (input: { readonly model: typeof AppModelSchema.Type }) => [
  HtmlHead.meta({ name: "color-scheme", content: input.model.route.search.mode }),
  Head.title(getTitle(input.model))
]
