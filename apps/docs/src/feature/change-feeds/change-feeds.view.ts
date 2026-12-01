import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { changeFeedsPage } from "./change-feeds.constant.ts"

export const ChangeFeedsPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "change-feeds", changeFeedsPage)
