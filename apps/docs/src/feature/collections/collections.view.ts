import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { collectionsPage } from "./collections.constant.ts"

export const CollectionsPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "collections", collectionsPage)
