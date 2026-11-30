import { Match, Predicate } from "effect"
import type { CmpOpSchema, Col, Expr, JsonSchema, Param } from "./expr.schema.ts"

export type Operand<A> = Col<A> | Param<A> | (A & typeof JsonSchema.Type)

const isNode = (u: unknown): u is Col | Param =>
  Predicate.isObject(u) && Predicate.hasProperty(u, "_tag") && (u._tag === "Col" || u._tag === "Param")

const operand = (u: unknown): Expr =>
  Match.value(isNode(u)).pipe(
    Match.when(true, () => u as Col | Param),
    Match.orElse((): Expr => ({ _tag: "Lit", value: u as typeof JsonSchema.Type }))
  )

const cmp = (op: typeof CmpOpSchema.Type, left: unknown, right: unknown): Expr => ({
  _tag: "Cmp",
  op,
  left: operand(left),
  right: operand(right)
})

export const col = <A>(table: string, name: string): Col<A> => ({ _tag: "Col", table, name })
export const param = <A>(name: string): Param<A> => ({ _tag: "Param", name })
export const lit = (value: typeof JsonSchema.Type): Expr => ({ _tag: "Lit", value })

export const eq = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => cmp("eq", left, right)
export const neq = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => cmp("neq", left, right)
export const lt = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => cmp("lt", left, right)
export const lte = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => cmp("lte", left, right)
export const gt = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => cmp("gt", left, right)
export const gte = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => cmp("gte", left, right)

export const isIn = <A>(c: Col<A>, values: ReadonlyArray<Operand<NoInfer<A>>>): Expr => ({
  _tag: "In",
  not: false,
  col: c,
  values: values.map(operand)
})
export const isNotIn = <A>(c: Col<A>, values: ReadonlyArray<Operand<NoInfer<A>>>): Expr => ({
  _tag: "In",
  not: true,
  col: c,
  values: values.map(operand)
})
export const isNull = (c: Col): Expr => ({ _tag: "IsNull", not: false, col: c })
export const isNotNull = (c: Col): Expr => ({ _tag: "IsNull", not: true, col: c })
export const startsWith = (c: Col<string | null>, prefix: Operand<string>): Expr => ({
  _tag: "StartsWith",
  col: c,
  prefix: operand(prefix)
})
export const and = (...args: ReadonlyArray<Expr>): Expr => ({ _tag: "And", args })
export const or = (...args: ReadonlyArray<Expr>): Expr => ({ _tag: "Or", args })
export const not = (arg: Expr): Expr => ({ _tag: "Not", arg })
