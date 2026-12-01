import { Match, Predicate } from "effect"
import type { Statement } from "effect/sql"
import { getComparison } from "./collection-expression.pure.ts"
import {
  type CmpOpSchema,
  type EnvSchema,
  type Expression,
  type ExpressionInputSchema,
  type JsonSchema,
  type MapExpressionToFragmentInputSchema,
  UnboundParam
} from "./collection-expression.schema.ts"

const fieldOf = (value: unknown, field: string): unknown =>
  Match.value(value).pipe(
    Match.when(Predicate.hasProperty(field), (record) => record[field]),
    Match.orElse(() => undefined)
  )

const sqlOps: Record<typeof CmpOpSchema.Type, string> = { eq: "=", neq: "<>", lt: "<", lte: "<=", gt: ">", gte: ">=" }

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`)

const litValue = (e: Expression): typeof JsonSchema.Type => {
  if (e._tag !== "Lit") {
    throw new UnboundParam({ name: e._tag })
  }
  return e.value
}

const pick = (flag: boolean, yes: string, no: string) =>
  Match.value(flag).pipe(
    Match.when(true, () => yes),
    Match.orElse(() => no)
  )

export const mapExpressionToFragment = ({
  expr,
  sql
}: typeof MapExpressionToFragmentInputSchema.Type): Statement.Fragment => {
  const go = (e: Expression): Statement.Fragment => {
    switch (e._tag) {
      case "Col":
        return sql`${sql(`${e.table}.${e.name}`)}`
      case "Lit": {
        const value = e.value
        if (typeof value === "boolean") {
          const bit = Number(value)
          return sql.onDialectOrElse({ sqlite: () => sql`${bit}`, orElse: () => sql`${value}` })
        }
        return sql`${value}`
      }
      case "Param":
        throw new UnboundParam({ name: e.name })
      case "Cmp":
        return sql`${go(e.left)} ${sql.literal(sqlOps[e.op])} ${go(e.right)}`
      case "In":
        if (e.values.length === 0) {
          return sql.literal(pick(e.not, "1=1", "1=0"))
        }
        return sql`${go(e.col)} ${sql.literal(pick(e.not, "NOT IN", "IN"))} ${sql.in(e.values.map(litValue))}`
      case "IsNull":
        return sql`${go(e.col)} ${sql.literal(pick(e.not, "IS NOT NULL", "IS NULL"))}`
      case "StartsWith": {
        const prefix = litValue(e.prefix)
        if (prefix === null) {
          return sql`${go(e.col)} = NULL`
        }
        return sql.onDialectOrElse({
          sqlite: () => sql`substr(${go(e.col)}, 1, length(${prefix})) = ${prefix}`,
          orElse: () => sql`${go(e.col)} LIKE ${escapeLike(String(prefix)) + "%"}`
        })
      }
      case "And":
        if (e.args.length === 0) {
          return sql.literal("1=1")
        }
        return sql.and(e.args.map(go))
      case "Or":
        if (e.args.length === 0) {
          return sql.literal("1=0")
        }
        return sql.or(e.args.map(go))
      case "Not":
        return sql`NOT (${go(e.arg)})`
    }
  }
  return go(expr)
}

type Tri = boolean | null

const applyOp = (op: typeof CmpOpSchema.Type, d: number): boolean =>
  Match.value(op).pipe(
    Match.when("eq", () => d === 0),
    Match.when("neq", () => d !== 0),
    Match.when("lt", () => d < 0),
    Match.when("lte", () => d <= 0),
    Match.when("gt", () => d > 0),
    Match.when("gte", () => d >= 0),
    Match.exhaustive
  )

const valueOf = (e: Expression, env: typeof EnvSchema.Type): unknown => {
  switch (e._tag) {
    case "Col":
      return fieldOf(env[e.table], e.name) ?? null
    case "Lit":
      return e.value
    case "Param":
      throw new UnboundParam({ name: e.name })
    default:
      return test(e, env)
  }
}

const anyOf = (results: ReadonlyArray<Tri>, decisive: boolean): Tri => {
  if (results.includes(decisive)) {
    return decisive
  }
  if (results.includes(null)) {
    return null
  }
  return !decisive
}

const test = (e: Expression, env: typeof EnvSchema.Type): Tri => {
  switch (e._tag) {
    case "Col":
    case "Lit":
    case "Param": {
      const v = valueOf(e, env)
      if (v === null) {
        return null
      }
      return Boolean(v)
    }
    case "Cmp": {
      const l = valueOf(e.left, env)
      const r = valueOf(e.right, env)
      if (l === null || r === null) {
        return null
      }
      return applyOp(e.op, getComparison({ left: l, right: r }))
    }
    case "In": {
      if (e.values.length === 0) {
        return e.not
      }
      const v = valueOf(e.col, env)
      if (v === null) {
        return null
      }
      const values = e.values.map((c) => valueOf(c, env))
      if (values.some((x) => x !== null && getComparison({ left: v, right: x }) === 0)) {
        return !e.not
      }
      if (values.includes(null)) {
        return null
      }
      return e.not
    }
    case "IsNull":
      return (valueOf(e.col, env) === null) !== e.not
    case "StartsWith": {
      const v = valueOf(e.col, env)
      const p = valueOf(e.prefix, env)
      if (v === null || p === null) {
        return null
      }
      return String(v).startsWith(String(p))
    }
    case "And":
      return anyOf(
        e.args.map((a) => test(a, env)),
        false
      )
    case "Or":
      return anyOf(
        e.args.map((a) => test(a, env)),
        true
      )
    case "Not": {
      const r = test(e.arg, env)
      if (r === null) {
        return null
      }
      return !r
    }
  }
}

export const mapExpressionToPredicate =
  ({ expr }: typeof ExpressionInputSchema.Type) =>
  (env: typeof EnvSchema.Type): boolean =>
    test(expr, env) === true
