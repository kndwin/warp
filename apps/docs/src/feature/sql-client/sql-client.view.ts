import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { sqlClientPage } from "./sql-client.constant.ts"

export const SqlClientPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "sql-client", sqlClientPage)
