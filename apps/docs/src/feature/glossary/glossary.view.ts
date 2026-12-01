import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { glossaryPage } from "./glossary.constant.ts"

export const GlossaryPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "glossary", glossaryPage, stack)
