import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { serverQbApiPage } from "./server-qb-api.constant.ts"

export const ServerQbApiPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "server-qb-api", serverQbApiPage)
