import { Head } from "@effect/ui"
import { type Html, HtmlHead } from "@effect/ui/html"
import { Match } from "effect"
import { ConceptsPage } from "../../feature/concepts/concepts.view.ts"
import { ExamplesPage } from "../../feature/examples/examples.view.ts"
import { GetStartedPage } from "../../feature/get-started/get-started.view.ts"
import { IntroductionPage } from "../../feature/introduction/introduction.view.ts"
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
    { tag: "Introduction", title: "Introduction", route: AppRoute.Introduction({ search }) },
    { tag: "GetStarted", title: "Get started", route: AppRoute.GetStarted({ search }) },
    { tag: "Concepts", title: "Concepts", route: AppRoute.Concepts({ search }) },
    { tag: "Examples", title: "Example", route: AppRoute.Examples({ search }) }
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

const Header = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type, onMode: Msg) =>
  LayoutHeader(h.header).children(
    ButtonLink(h.a.attr("href", AppRoute.print(AppRoute.Introduction({ search: model.route.search }))), {
      tone: "ghost"
    }).children(Logo(h, 20), Text(h.span, { weight: "semibold" }).children("warp")),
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

const Sidebar = <Msg>(h: Html.H<Msg>, model: typeof AppModelSchema.Type) =>
  Section(h.div, { gap: "1", pad: "4" }).children(
    Text(h.div, { size: "1", weight: "semibold", tone: "muted", caps: true }).children("Guide"),
    ...getPages(model).map((page) =>
      ButtonLink(
        h.a.attr("href", AppRoute.print(page.route)).attr("aria-current", getCurrent(page.tag === model.route._tag)),
        { tone: "ghost", size: "1", fill: true }
      ).children(page.title)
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
      Concepts: () => ConceptsPage(h),
      Examples: () => ExamplesPage(h),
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
        Header(h, model, AppMessageSchema.PressedMode()),
        LayoutPanel(h.nav, { side: "start", flush: true }).attr("aria-label", "Pages").children(Sidebar(h, model)),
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
