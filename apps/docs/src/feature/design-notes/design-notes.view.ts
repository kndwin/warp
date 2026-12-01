import type { Html } from "@effect/ui/html"
import type { StackSchema } from "../../platform/look/look.schema.ts"
import { ContentPage } from "../../platform/content/content.view.ts"
import { designNotesPage } from "./design-notes.constant.ts"

export const DesignNotesPage = <Msg>(h: Html.H<Msg>, stack: typeof StackSchema.Type) =>
  ContentPage(h, "design-notes", designNotesPage, stack)
