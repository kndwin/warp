import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { reactPage } from "./react.constant.ts"

export const ReactPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "react", reactPage)
