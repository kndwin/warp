import { Predicate, Schema } from "effect"
import type { Statement } from "effect/sql"

export const JsonSchema = Schema.NullOr(Schema.Union([Schema.String, Schema.Number, Schema.Boolean]))
export type Json = typeof JsonSchema.Type

export const CmpOpSchema = Schema.Literals(["eq", "neq", "lt", "lte", "gt", "gte"])
export type CmpOp = typeof CmpOpSchema.Type

export interface Col<A = unknown> {
  readonly _tag: "Col"
  readonly table: string
  readonly name: string
  readonly "~type"?: A
}
export interface Param<A = unknown> {
  readonly _tag: "Param"
  readonly name: string
  readonly "~type"?: A
}
export interface Lit {
  readonly _tag: "Lit"
  readonly value: Json
}
export interface Cmp {
  readonly _tag: "Cmp"
  readonly op: CmpOp
  readonly left: Expr
  readonly right: Expr
}
export interface In {
  readonly _tag: "In"
  readonly not: boolean
  readonly col: Expr
  readonly values: ReadonlyArray<Expr>
}
export interface IsNull {
  readonly _tag: "IsNull"
  readonly not: boolean
  readonly col: Expr
}
export interface StartsWith {
  readonly _tag: "StartsWith"
  readonly col: Expr
  readonly prefix: Expr
}
export interface And {
  readonly _tag: "And"
  readonly args: ReadonlyArray<Expr>
}
export interface Or {
  readonly _tag: "Or"
  readonly args: ReadonlyArray<Expr>
}
export interface Not {
  readonly _tag: "Not"
  readonly arg: Expr
}

export type Expr = Col | Param | Lit | Cmp | In | IsNull | StartsWith | And | Or | Not

const ExprRefSchema = Schema.suspend((): Schema.Codec<Expr> => ExprSchema)

export const ExprSchema: Schema.Codec<Expr> = Schema.Union([
  Schema.TaggedStruct("Col", { table: Schema.String, name: Schema.String }),
  Schema.TaggedStruct("Param", { name: Schema.String }),
  Schema.TaggedStruct("Lit", { value: JsonSchema }),
  Schema.TaggedStruct("Cmp", { op: CmpOpSchema, left: ExprRefSchema, right: ExprRefSchema }),
  Schema.TaggedStruct("In", { not: Schema.Boolean, col: ExprRefSchema, values: Schema.Array(ExprRefSchema) }),
  Schema.TaggedStruct("IsNull", { not: Schema.Boolean, col: ExprRefSchema }),
  Schema.TaggedStruct("StartsWith", { col: ExprRefSchema, prefix: ExprRefSchema }),
  Schema.TaggedStruct("And", { args: Schema.Array(ExprRefSchema) }),
  Schema.TaggedStruct("Or", { args: Schema.Array(ExprRefSchema) }),
  Schema.TaggedStruct("Not", { arg: ExprRefSchema })
])

export const ParamsSchema = Schema.Record(Schema.String, JsonSchema)
export type Params = typeof ParamsSchema.Type

export const EnvSchema = Schema.Record(Schema.String, Schema.UndefinedOr(Schema.Record(Schema.String, Schema.Unknown)))
export type Env = typeof EnvSchema.Type

export const SqlConstructorSchema = Schema.declare((u: unknown): u is Statement.Constructor => Predicate.isFunction(u))

export const ExprInputSchema = Schema.Struct({ expr: ExprSchema })
export type ExprInput = typeof ExprInputSchema.Type

export const ComposeBoundInputSchema = Schema.Struct({ expr: ExprSchema, params: ParamsSchema })
export type ComposeBoundInput = typeof ComposeBoundInputSchema.Type

export const GetComparisonInputSchema = Schema.Struct({ left: Schema.Unknown, right: Schema.Unknown })
export type GetComparisonInput = typeof GetComparisonInputSchema.Type

export const MapExprToFragmentInputSchema = Schema.Struct({ expr: ExprSchema, sql: SqlConstructorSchema })
export type MapExprToFragmentInput = typeof MapExprToFragmentInputSchema.Type

export class UnboundParam extends Schema.TaggedError<UnboundParam>()("UnboundParam", {
  name: Schema.String
}) {}
