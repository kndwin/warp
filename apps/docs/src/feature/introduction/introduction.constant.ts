import type { BlockSchema, PageSchema } from "../../platform/content/content.schema.ts"
import { syncDemoFiles } from "./sync-demo-files.constant.ts"

export const introductionCode: typeof BlockSchema.Type = { _tag: "Files", files: syncDemoFiles }

export const planTitle = "Used with Plan"

export const planText =
  "Plan is a language for specifying an app before it is built. A plan declares its shapes, and which of them each screen syncs: plan generate writes the Warp shapes, their SQL and the client's collections."

export const planUrl = "https://plan.kndwin.dev"

export const introductionPage: typeof PageSchema.Type = {
  title: "warp",
  summary: "An Effect-native sync engine.",
  sections: [
    { heading: "How it fits", blocks: [introductionCode] },
    { heading: planTitle, blocks: [{ _tag: "Text", text: `${planText} ${planUrl}` }] }
  ]
}
