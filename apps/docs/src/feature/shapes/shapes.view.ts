import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { shapesPage } from "./shapes.constant.ts"

export const ShapesPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "shapes", shapesPage)
