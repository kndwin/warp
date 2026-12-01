import { Head } from "@effect/ui"
import { type Html, HtmlHead } from "@effect/ui/html"
import { Array, Match, Option } from "effect"
import { ClientApiPage } from "../../feature/client-api/client-api.view.ts"
import { ChangeFeedsPage } from "../../feature/change-feeds/change-feeds.view.ts"
import { CollectionsPage } from "../../feature/collections/collections.view.ts"
import { DesignNotesPage } from "../../feature/design-notes/design-notes.view.ts"
import { EffectQbPage } from "../../feature/effect-qb/effect-qb.view.ts"
import { EffectUiPage } from "../../feature/effect-ui/effect-ui.view.ts"
import { ExamplesPage } from "../../feature/examples/examples.view.ts"
import { GlossaryPage } from "../../feature/glossary/glossary.view.ts"
import { GetStartedPage } from "../../feature/get-started/get-started.view.ts"
import { IntroductionPage } from "../../feature/introduction/introduction.view.ts"
import { ReactPage } from "../../feature/react/react.view.ts"
import { ReyloPage } from "../../feature/reylo/reylo.view.ts"
import { SchemaApiPage } from "../../feature/schema-api/schema-api.view.ts"
import { ServerApiPage } from "../../feature/server-api/server-api.view.ts"
import { ServerQbApiPage } from "../../feature/server-qb-api/server-qb-api.view.ts"
import { ServerReyloApiPage } from "../../feature/server-reylo-api/server-reylo-api.view.ts"
import { ShapesPage } from "../../feature/shapes/shapes.view.ts"
import { SqlClientPage } from "../../feature/sql-client/sql-client.view.ts"
import { getMode } from "../look/look.pure.ts"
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
    {
      area: "Guide",
      group: "Start",
      tag: "Introduction",
      title: "Introduction",
      route: AppRoute.Introduction({ search })
    },
    { area: "Guide", group: "Start", tag: "GetStarted", title: "Get started", route: AppRoute.GetStarted({ search }) },
    { area: "Guide", group: "Start", tag: "Examples", title: "Example app", route: AppRoute.Examples({ search }) },
    { area: "Guide", group: "Concepts", tag: "Shapes", title: "Shapes", route: AppRoute.Shapes({ search }) },
    {
      area: "Guide",
      group: "Concepts",
      tag: "Collections",
      title: "Collections",
      route: AppRoute.Collections({ search })
    },
    {
      area: "Guide",
      group: "Concepts",
      tag: "ChangeFeeds",
      title: "Change feeds",
      route: AppRoute.ChangeFeeds({ search })
    },
    {
      area: "Integrations",
      group: "Clients",
      tag: "EffectUi",
      title: "effect-ui",
      route: AppRoute.EffectUi({ search })
    },
    { area: "Integrations", group: "Clients", tag: "React", title: "React", route: AppRoute.React({ search }) },
    {
      area: "Integrations",
      group: "Servers",
      tag: "SqlClient",
      title: "effect/sql",
      route: AppRoute.SqlClient({ search })
    },
    {
      area: "Integrations",
      group: "Servers",
      tag: "EffectQb",
      title: "effect-qb",
      route: AppRoute.EffectQb({ search })
    },
    { area: "Integrations", group: "Servers", tag: "Reylo", title: "reylo", route: AppRoute.Reylo({ search }) },
    { area: "Reference", group: "Overview", tag: "Glossary", title: "Glossary", route: AppRoute.Glossary({ search }) },
    {
      area: "Reference",
      group: "Overview",
      tag: "DesignNotes",
      title: "Design notes",
      route: AppRoute.DesignNotes({ search })
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "SchemaApi",
      title: "@warp/schema",
      route: AppRoute.SchemaApi({ search })
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ServerApi",
      title: "@warp/server",
      route: AppRoute.ServerApi({ search })
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ServerQbApi",
      title: "@warp/server-qb",
      route: AppRoute.ServerQbApi({ search })
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ServerReyloApi",
      title: "@warp/server-reylo",
      route: AppRoute.ServerReyloApi({ search })
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ClientApi",
      title: "@warp/client",
      route: AppRoute.ClientApi({ search })
    }
  ]
}

type Page = ReturnType<typeof getPages>[number]

const areas = ["Guide", "Integrations", "Reference"]

const getPage = (model: typeof AppModelSchema.Type) => getPages(model).find((page) => page.tag === model.route._tag)

const getArea = (model: typeof AppModelSchema.Type) =>
  Match.value(getPage(model)).pipe(
    Match.when(undefined, () => "Guide"),
    Match.orElse((page) => page.area)
  )

const getAreaPages = (model: typeof AppModelSchema.Type, area: string) =>
  getPages(model).filter((page) => page.area === area)

const getModelMode = (model: typeof AppModelSchema.Type) =>
  getMode({ chosen: model.route.search.mode, system: model.system })

const getTitle = (model: typeof AppModelSchema.Type) =>
  Match.value(getPage(model)).pipe(
    Match.when(undefined, () => "Not found · warp"),
    Match.when({ tag: "Introduction" }, () => "warp · an Effect-native sync engine"),
    Match.orElse((page) => `${page.title} · warp`)
  )

const getCurrent = (current: boolean) =>
  Match.value(current).pipe(
    Match.when(true, () => "page"),
    Match.orElse(() => undefined)
  )

const PageLink = <Msg>(h: Html.H<Msg>, page: Page, text: string, current: boolean, fill: boolean) =>
  ButtonLink(h.a.attr("href", AppRoute.print(page.route)).attr("aria-current", getCurrent(current)), {
    tone: "ghost",
    size: "1",
    fill
  }).children(text)

const AreaTabs = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type, className: string) =>
  HStack(h.nav, { gap: "1" })
    .attr("aria-label", "Docs")
    .attr("class", className)
    .children(...areas.map((area) => PageLink(h, getAreaPages(model, area)[0]!, area, area === getArea(model), false)))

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
      }).children(Logo(h, 20), Text(h.span, { weight: "semibold" }).children("warp")),
      AreaTabs(h, model, "warp-area-tabs")
    ),
    HStack(h.div, { gap: "2", align: "center" }).children(
      Button(h, {
        size: "1",
        onPress: onMode,
        label: Match.value(getModelMode(model)).pipe(
          Match.when("light", () => "Dark mode"),
          Match.orElse(() => "Light mode")
        ),
        children: Match.value(getModelMode(model)).pipe(
          Match.when("light", () => "☾"),
          Match.orElse(() => "☀")
        )
      }),
      ButtonLink(h.a.attr("href", repository), { tone: "ghost", size: "1" }).children("GitHub")
    )
  )

const Sidebar = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type) => {
  const pages = getAreaPages(model, getArea(model))
  return Section(h.div, { gap: "6", pad: "4" }).children(
    AreaTabs(h, model, "warp-menu-tabs"),
    ...[...new Set(pages.map((page) => page.group))].map((group) =>
      VStack(h.div, { gap: "1" }).children(
        Text(h.div, { size: "1", weight: "semibold", tone: "muted", caps: true }).children(group),
        ...pages
          .filter((page) => page.group === group)
          .map((page) => PageLink(h, page, page.title, page.tag === model.route._tag, true))
      )
    )
  )
}

const Pager = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type) => {
  const pages = getAreaPages(model, getArea(model))
  const index = pages.findIndex((page) => page.tag === model.route._tag)
  const link = (at: number, label: (page: Page) => string) =>
    Option.match(Array.get(pages, at), {
      onNone: () => h.span,
      onSome: (page) => PageLink(h, page, label(page), false, false)
    })
  return Match.value(index === -1 || model.route._tag === "Introduction").pipe(
    Match.when(true, () => h.span),
    Match.orElse(() =>
      HStack(h.nav, { justify: "between", gap: "3" })
        .attr("aria-label", "Next and previous")
        .children(
          link(index - 1, (page) => `← ${page.title}`),
          link(index + 1, (page) => `${page.title} →`)
        )
    )
  )
}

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
      Glossary: () => GlossaryPage(h),
      SchemaApi: () => SchemaApiPage(h),
      ServerApi: () => ServerApiPage(h),
      ServerQbApi: () => ServerQbApiPage(h),
      ServerReyloApi: () => ServerReyloApiPage(h),
      ClientApi: () => ClientApiPage(h),
      DesignNotes: () => DesignNotesPage(h),
      NotFound: () =>
        VStack(h.div, { gap: "4" }).children(
          Text(h.h1, { size: "6", weight: "semibold" }).children("Not found"),
          Text(h.p, { size: "4", tone: "muted" }).children("There's no page at this address."),
          PageLink(h, getPages(model)[0]!, "Back to the introduction", false, false)
        )
    })
  )
}

export const view = (def: typeof AppDef) =>
  def.view((h, model) =>
    Layout(h.div)
      .attr("data-theme", "brand")
      .attr("data-mode", getModelMode(model))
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
            .children(Body(h, model), Pager(h, model))
        )
      )
  )

export const head = (_def: typeof AppDef) => (input: { readonly model: typeof AppModelSchema.Type }) => [
  HtmlHead.meta({ name: "color-scheme", content: getModelMode(input.model) }),
  Head.title(getTitle(input.model))
]
