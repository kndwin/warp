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

const getField = ({ value, field }: { readonly value: unknown; readonly field: string }): unknown =>
  Match.value(value).pipe(
    Match.when(Predicate.hasProperty(field), (record) => record[field]),
    Match.orElse(() => undefined)
  )

const sqlOps: Record<typeof CmpOpSchema.Type, string> = { eq: "=", neq: "<>", lt: "<", lte: "<=", gt: ">", gte: ">=" }

const getEscapedLike = ({ text }: { readonly text: string }) => text.replace(/[\\%_]/g, (c) => `\\${c}`)

const getLitValue = ({ e }: { readonly e: Expression }): typeof JsonSchema.Type => {
  if (e._tag !== "Lit") {
    throw new UnboundParam({ name: e._tag })
  }
  return e.value
}

const getChoice = ({ flag, yes, no }: { readonly flag: boolean; readonly yes: string; readonly no: string }) =>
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
          return sql.literal(getChoice({ flag: e.not, yes: "1=1", no: "1=0" }))
        }
        return sql`${go(e.col)} ${sql.literal(getChoice({ flag: e.not, yes: "NOT IN", no: "IN" }))} ${sql.in(e.values.map((value) => getLitValue({ e: value })))}`
      case "IsNull":
        return sql`${go(e.col)} ${sql.literal(getChoice({ flag: e.not, yes: "IS NOT NULL", no: "IS NULL" }))}`
      case "StartsWith": {
        const prefix = getLitValue({ e: e.prefix })
        if (prefix === null) {
          return sql`${go(e.col)} = NULL`
        }
        return sql.onDialectOrElse({
          sqlite: () => sql`substr(${go(e.col)}, 1, length(${prefix})) = ${prefix}`,
          orElse: () => sql`${go(e.col)} LIKE ${getEscapedLike({ text: String(prefix) }) + "%"}`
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

const isOpSatisfied = ({ op, d }: { readonly op: typeof CmpOpSchema.Type; readonly d: number }): boolean =>
  Match.value(op).pipe(
    Match.when("eq", () => d === 0),
    Match.when("neq", () => d !== 0),
    Match.when("lt", () => d < 0),
    Match.when("lte", () => d <= 0),
    Match.when("gt", () => d > 0),
    Match.when("gte", () => d >= 0),
    Match.exhaustive
  )

const getValue = ({ e, env }: { readonly e: Expression; readonly env: typeof EnvSchema.Type }): unknown => {
  switch (e._tag) {
    case "Col":
      return getField({ value: env[e.table], field: e.name }) ?? null
    case "Lit":
      return e.value
    case "Param":
      throw new UnboundParam({ name: e.name })
    default:
      return getTruth({ e, env })
  }
}

const getAnyOf = ({ results, decisive }: { readonly results: ReadonlyArray<Tri>; readonly decisive: boolean }): Tri => {
  if (results.includes(decisive)) {
    return decisive
  }
  if (results.includes(null)) {
    return null
  }
  return !decisive
}

const getTruth = ({ e, env }: { readonly e: Expression; readonly env: typeof EnvSchema.Type }): Tri => {
  switch (e._tag) {
    case "Col":
    case "Lit":
    case "Param": {
      const v = getValue({ e, env })
      if (v === null) {
        return null
      }
      return Boolean(v)
    }
    case "Cmp": {
      const l = getValue({ e: e.left, env })
      const r = getValue({ e: e.right, env })
      if (l === null || r === null) {
        return null
      }
      return isOpSatisfied({ op: e.op, d: getComparison({ left: l, right: r }) })
    }
    case "In": {
      if (e.values.length === 0) {
        return e.not
      }
      const v = getValue({ e: e.col, env })
      if (v === null) {
        return null
      }
      const values = e.values.map((c) => getValue({ e: c, env }))
      if (values.some((x) => x !== null && getComparison({ left: v, right: x }) === 0)) {
        return !e.not
      }
      if (values.includes(null)) {
        return null
      }
      return e.not
    }
    case "IsNull":
      return (getValue({ e: e.col, env }) === null) !== e.not
    case "StartsWith": {
      const v = getValue({ e: e.col, env })
      const p = getValue({ e: e.prefix, env })
      if (v === null || p === null) {
        return null
      }
      return String(v).startsWith(String(p))
    }
    case "And":
      return getAnyOf({ results: e.args.map((a) => getTruth({ e: a, env })), decisive: false })
    case "Or":
      return getAnyOf({ results: e.args.map((a) => getTruth({ e: a, env })), decisive: true })
    case "Not": {
      const r = getTruth({ e: e.arg, env })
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
    getTruth({ e: expr, env }) === true
