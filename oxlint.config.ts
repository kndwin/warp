import { defineConfig } from "oxlint"
import { ruleIds } from "./tools/lint/src/feature/oxlint/plugin.build.ts"

export default defineConfig({
  plugins: ["typescript", "unicorn", "oxc", "import"],
  categories: { correctness: "error", suspicious: "warn" },
  ignorePatterns: ["vendor/**", "**/dist/**", "**/node_modules/**", "**/src/platform/ui/**", "**/*.generated.ts"],
  jsPlugins: ["./tools/lint/src/feature/oxlint/plugin.build.ts"],
  rules: {
    "typescript/no-explicit-any": "off",
    "import/no-unassigned-import": "off",
    "import/default": "off",
    "no-unused-vars": "error",
    eqeqeq: "error",
    curly: ["error", "all"],
    "no-underscore-dangle": ["warn", { allow: ["_tag"] }],
    ...Object.fromEntries(ruleIds.map((id) => [`warp/${id}`, "error" as const]))
  }
})
