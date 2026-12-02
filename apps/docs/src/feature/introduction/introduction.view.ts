import type { Html } from "@effect/ui/html"
import type * as View from "@effect/ui/View"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentBlock } from "../../platform/content/content.view.ts"
import { Logo } from "../../platform/logo/logo.view.ts"
import { ButtonLink } from "../../platform/ui/button.ts"
import { HStack, VStack } from "../../platform/ui/stack.ts"
import { Text } from "../../platform/ui/text.ts"
import { introductionCode } from "./introduction.constant.ts"

export const IntroductionPage = <Msg>(
  h: Html.H<Msg>,
  links: { readonly getStarted: string; readonly examples: string },
  stack: typeof StackSchema.Type,
  demo: View.Input<Msg, never>
) =>
  VStack(h.article, { gap: "8" }).children(
    VStack(h.header, { gap: "4", align: "center" })
      .attr("style", "padding: 48px 0 8px; text-align: center;")
      .children(
        Logo(h, 72),
        Text(h.h1, { size: "6", weight: "semibold" })
          .attr("style", "font-size: 3rem; line-height: 1;")
          .children("warp"),
        Text(h.p, { size: "5", weight: "medium" }).children("An Effect-native sync engine."),
        HStack(h.div, { gap: "2", justify: "center", wrap: true }).children(
          ButtonLink(h.a.attr("href", links.getStarted), { tone: "primary" }).children("Get started"),
          ButtonLink(h.a.attr("href", links.examples), { tone: "neutral" }).children("See the example")
        )
      ),
    demo,
    h.div
      .attr("style", "width: 100%; max-width: 52rem; margin: 0 auto;")
      .children(ContentBlock(h, "introduction-code", introductionCode, stack))
  )
