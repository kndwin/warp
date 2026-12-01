import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { serverApiPage } from "./server-api.constant.ts"

export const ServerApiPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "server-api", serverApiPage)
