import type { Html } from "@effect/ui/html"
import { ContentPage } from "../../platform/content/content.view.ts"
import { schemaApiPage } from "./schema-api.constant.ts"

export const SchemaApiPage = <Msg>(h: Html.H<Msg>) => ContentPage(h, "schema-api", schemaApiPage)
