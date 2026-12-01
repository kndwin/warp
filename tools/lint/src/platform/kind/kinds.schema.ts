import { Schema } from "effect"

export const PathInputSchema = Schema.Struct({ path: Schema.String })

export const RuleFileInputSchema = Schema.Struct({ ruleFile: Schema.String })

export const MapRuleKindToDocPathInputSchema = Schema.Struct({ dir: Schema.String, kind: Schema.String })

export const IsInScopeInputSchema = Schema.Struct({ ruleFile: Schema.String, file: Schema.String })
