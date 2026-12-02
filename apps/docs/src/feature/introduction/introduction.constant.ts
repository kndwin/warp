import type { BlockSchema, PageSchema } from "../../platform/content/content.schema.ts"
import { syncDemoFiles } from "./sync-demo-files.constant.ts"

export const introductionCode: typeof BlockSchema.Type = { _tag: "Files", files: syncDemoFiles }

export const introductionPage: typeof PageSchema.Type = {
  title: "warp",
  summary: "An Effect-native sync engine.",
  sections: [{ heading: "How it fits", blocks: [introductionCode] }]
}
