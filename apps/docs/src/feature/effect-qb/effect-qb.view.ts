import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { effectQbPage } from "./effect-qb.constant.ts"

export const EffectQbPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "effect-qb", effectQbPage)
