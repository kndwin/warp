import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { serverReyloApiPage } from "./server-reylo-api.constant.ts"

export const ServerReyloApiPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "server-reylo-api", serverReyloApiPage, stack)
