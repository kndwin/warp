import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { changeFeedsPage } from "./change-feeds.constant.ts"

export const ChangeFeedsPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "change-feeds", changeFeedsPage, stack)
