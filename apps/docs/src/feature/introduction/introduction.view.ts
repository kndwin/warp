import type { Html } from "@effect/ui/html"
import { ContentSection } from "../../platform/content/content.view.ts"
import { Logo } from "../../platform/logo/logo.view.ts"
import { ButtonLink } from "../../platform/ui/button.ts"
import { HStack, VStack } from "../../platform/ui/stack.ts"
import { Text } from "../../platform/ui/text.ts"
import { introductionSections, pitch, tagline } from "./introduction.constant.ts"

export const IntroductionPage = <Msg>(
  h: Html.H<Msg>,
  links: { readonly getStarted: string; readonly examples: string }
) =>
  VStack(h.article, { gap: "12" }).children(
    VStack(h.header, { gap: "4", align: "center" })
      .attr("style", "padding: 48px 0 8px; text-align: center;")
      .children(
        Logo(h, 72),
        Text(h.h1, { size: "6", weight: "semibold" })
          .attr("style", "font-size: 3rem; line-height: 1;")
          .children("Warp"),
        Text(h.p, { size: "5", weight: "medium" }).children(tagline),
        Text(h.p, { size: "3", tone: "muted" }).attr("style", "max-width: 40rem; line-height: 1.6;").children(pitch),
        HStack(h.div, { gap: "2", justify: "center", wrap: true }).children(
          ButtonLink(h.a.attr("href", links.getStarted), { tone: "primary" }).children("Get started"),
          ButtonLink(h.a.attr("href", links.examples), { tone: "neutral" }).children("See the example")
        )
      ),
    ...introductionSections.map((section, index) => ContentSection(h, `introduction-${index}`, section))
  )
