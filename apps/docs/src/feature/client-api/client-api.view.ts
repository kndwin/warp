import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { clientApiPage } from "./client-api.constant.ts"

export const ClientApiPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "client-api", clientApiPage)
