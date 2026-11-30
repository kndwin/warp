import { Match, Predicate } from "effect"
import type { CmpOpSchema, Col, Expression, JsonSchema, Param } from "./collection-expression.schema.ts"

export type Operand<A> = Col<A> | Param<A> | (A & typeof JsonSchema.Type)

const isNode = (u: unknown): u is Col | Param =>
  Predicate.isObject(u) && Predicate.hasProperty(u, "_tag") && (u._tag === "Col" || u._tag === "Param")

const operand = (u: unknown): Expression =>
  Match.value(isNode(u)).pipe(
    Match.when(true, () => u as Col | Param),
    Match.orElse((): Expression => ({ _tag: "Lit", value: u as typeof JsonSchema.Type }))
  )

const cmp = (op: typeof CmpOpSchema.Type, left: unknown, right: unknown): Expression => ({
  _tag: "Cmp",
  op,
  left: operand(left),
  right: operand(right)
})

export const col = <A>(table: string, name: string): Col<A> => ({ _tag: "Col", table, name })
export const param = <A>(name: string): Param<A> => ({ _tag: "Param", name })
export const lit = (value: typeof JsonSchema.Type): Expression => ({ _tag: "Lit", value })

export const eq = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expression => cmp("eq", left, right)
export const neq = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expression => cmp("neq", left, right)
export const lt = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expression => cmp("lt", left, right)
export const lte = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expression => cmp("lte", left, right)
export const gt = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expression => cmp("gt", left, right)
export const gte = <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expression => cmp("gte", left, right)

export const isIn = <A>(c: Col<A>, values: ReadonlyArray<Operand<NoInfer<A>>>): Expression => ({
  _tag: "In",
  not: false,
  col: c,
  values: values.map(operand)
})
export const isNotIn = <A>(c: Col<A>, values: ReadonlyArray<Operand<NoInfer<A>>>): Expression => ({
  _tag: "In",
  not: true,
  col: c,
  values: values.map(operand)
})
export const isNull = (c: Col): Expression => ({ _tag: "IsNull", not: false, col: c })
export const isNotNull = (c: Col): Expression => ({ _tag: "IsNull", not: true, col: c })
export const startsWith = (c: Col<string | null>, prefix: Operand<string>): Expression => ({
  _tag: "StartsWith",
  col: c,
  prefix: operand(prefix)
})
export const and = (...args: ReadonlyArray<Expression>): Expression => ({ _tag: "And", args })
export const or = (...args: ReadonlyArray<Expression>): Expression => ({ _tag: "Or", args })
export const not = (arg: Expression): Expression => ({ _tag: "Not", arg })

export type Columns<R> = { readonly [K in keyof R & string]: Col<R[K], K> }
export type Params<P> = { readonly [K in keyof P & string]: Param<P[K]> }

export const columns = <R>(table: string): Columns<R> =>
  new Proxy({} as Columns<R>, { get: (_, name) => col(table, String(name)) })
export const params = <P>(): Params<P> => new Proxy({} as Params<P>, { get: (_, name) => param(String(name)) })
