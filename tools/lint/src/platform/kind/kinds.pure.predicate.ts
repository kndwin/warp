import { relative } from "node:path"
import { kinds, skipped } from "./kinds.constant.ts"
import { mapPathToPosixPath, mapRuleFileToRuleKind, mapRuleFileToScope } from "./kinds.pure.map.ts"
import type { IsInScopeInputSchema, PathInputSchema } from "./kinds.schema.ts"
export const isGoverned = ({ path }: typeof PathInputSchema.Type): boolean =>
  !skipped.test(mapPathToPosixPath({ path })) &&
  /(^|\/)(packages\/(themes\/)?[^/]+|apps\/[^/]+(?:\/(?!src\/|test\/)[^/]+)?|tools\/[^/]+)\/(src|test)\//.test(
    mapPathToPosixPath({ path })
  )

export const isInScope = ({ ruleFile, file }: typeof IsInScopeInputSchema.Type): boolean => {
  const within = mapPathToPosixPath({ path: relative(mapRuleFileToScope({ ruleFile }), file) })
  if (within.startsWith("..") || skipped.test(`/${within}`)) {
    return false
  }
  return (kinds[mapRuleFileToRuleKind({ ruleFile })] ?? []).some((suffix) => within.endsWith(suffix))
}
