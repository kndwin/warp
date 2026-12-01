import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { serverQbApiPage } from "./server-qb-api.constant.ts"

export const ServerQbApiPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "server-qb-api", serverQbApiPage, stack)
