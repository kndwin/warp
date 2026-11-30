import { Predicate, Schema } from "effect"
import type { Statement } from "effect/sql"

export const JsonSchema = Schema.NullOr(Schema.Union([Schema.String, Schema.Number, Schema.Boolean]))

export const CmpOpSchema = Schema.Literals(["eq", "neq", "lt", "lte", "gt", "gte"])

export interface Col<A = unknown, K extends string = string> {
  readonly _tag: "Col"
  readonly table: string
  readonly name: K
  readonly "~type"?: A
}
export interface Param<A = unknown> {
  readonly _tag: "Param"
  readonly name: string
  readonly "~type"?: A
}
export interface Lit {
  readonly _tag: "Lit"
  readonly value: typeof JsonSchema.Type
}
export interface Cmp {
  readonly _tag: "Cmp"
  readonly op: typeof CmpOpSchema.Type
  readonly left: Expression
  readonly right: Expression
}
export interface In {
  readonly _tag: "In"
  readonly not: boolean
  readonly col: Expression
  readonly values: ReadonlyArray<Expression>
}
export interface IsNull {
  readonly _tag: "IsNull"
  readonly not: boolean
  readonly col: Expression
}
export interface StartsWith {
  readonly _tag: "StartsWith"
  readonly col: Expression
  readonly prefix: Expression
}
export interface And {
  readonly _tag: "And"
  readonly args: ReadonlyArray<Expression>
}
export interface Or {
  readonly _tag: "Or"
  readonly args: ReadonlyArray<Expression>
}
export interface Not {
  readonly _tag: "Not"
  readonly arg: Expression
}

export type Expression = Col | Param | Lit | Cmp | In | IsNull | StartsWith | And | Or | Not

const ExpressionRefSchema = Schema.suspend((): Schema.Codec<Expression> => ExpressionSchema)

export const ExpressionSchema: Schema.Codec<Expression> = Schema.Union([
  Schema.TaggedStruct("Col", { table: Schema.String, name: Schema.String }),
  Schema.TaggedStruct("Param", { name: Schema.String }),
  Schema.TaggedStruct("Lit", { value: JsonSchema }),
  Schema.TaggedStruct("Cmp", { op: CmpOpSchema, left: ExpressionRefSchema, right: ExpressionRefSchema }),
  Schema.TaggedStruct("In", {
    not: Schema.Boolean,
    col: ExpressionRefSchema,
    values: Schema.Array(ExpressionRefSchema)
  }),
  Schema.TaggedStruct("IsNull", { not: Schema.Boolean, col: ExpressionRefSchema }),
  Schema.TaggedStruct("StartsWith", { col: ExpressionRefSchema, prefix: ExpressionRefSchema }),
  Schema.TaggedStruct("And", { args: Schema.Array(ExpressionRefSchema) }),
  Schema.TaggedStruct("Or", { args: Schema.Array(ExpressionRefSchema) }),
  Schema.TaggedStruct("Not", { arg: ExpressionRefSchema })
])

export const ParamsSchema = Schema.Record(Schema.String, JsonSchema)

export const EnvSchema = Schema.Record(Schema.String, Schema.Unknown)

export const SqlConstructorSchema = Schema.declare((u: unknown): u is Statement.Constructor => Predicate.isFunction(u))

export const ExpressionInputSchema = Schema.Struct({ expr: ExpressionSchema })

export const ComposeBoundInputSchema = Schema.Struct({ expr: ExpressionSchema, params: ParamsSchema })

export const GetComparisonInputSchema = Schema.Struct({ left: Schema.Unknown, right: Schema.Unknown })

export const MapExpressionToFragmentInputSchema = Schema.Struct({ expr: ExpressionSchema, sql: SqlConstructorSchema })

export class UnboundParam extends Schema.TaggedError<UnboundParam>()("UnboundParam", {
  name: Schema.String
}) {}
