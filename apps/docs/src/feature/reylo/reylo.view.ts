import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { reyloPage } from "./reylo.constant.ts"

export const ReyloPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "reylo", reyloPage)
