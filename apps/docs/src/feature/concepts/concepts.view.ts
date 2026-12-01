import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { conceptsPage } from "./concepts.constant.ts"

export const ConceptsPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "concepts", conceptsPage)
