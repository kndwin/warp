import { dirname, sep } from "node:path"
import type { MapRuleKindToDocPathInputSchema, PathInputSchema, RuleFileInputSchema } from "./kinds.schema.ts"
export const mapPathToPosixPath = ({ path }: typeof PathInputSchema.Type): string => path.split(sep).join("/")

export const mapRuleFileToRuleKind = ({ ruleFile }: typeof RuleFileInputSchema.Type): string =>
  mapPathToPosixPath({ path: dirname(ruleFile) })
    .split("/")
    .at(-1) ?? ""

export const mapRuleFileToScope = ({ ruleFile }: typeof RuleFileInputSchema.Type): string =>
  dirname(dirname(dirname(ruleFile)))

export const mapRuleKindToDocPath = ({ dir, kind }: typeof MapRuleKindToDocPathInputSchema.Type): string =>
  `${dir}/+rule/${kind}/${kind}.md`
