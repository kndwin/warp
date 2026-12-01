import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { effectUiPage } from "./effect-ui.constant.ts"

export const EffectUiPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "effect-ui", effectUiPage)
