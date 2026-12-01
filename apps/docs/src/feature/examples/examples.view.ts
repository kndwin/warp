import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { examplesPage } from "./examples.constant.ts"

export const ExamplesPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "examples", examplesPage, stack)
