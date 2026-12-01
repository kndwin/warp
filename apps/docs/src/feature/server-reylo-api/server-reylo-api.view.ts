import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { serverReyloApiPage } from "./server-reylo-api.constant.ts"

export const ServerReyloApiPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "server-reylo-api", serverReyloApiPage)
