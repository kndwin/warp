import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { reyloPage } from "./reylo.constant.ts"

export const ReyloPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "reylo", reyloPage, stack)
