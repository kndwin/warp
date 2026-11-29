/**
 * A serializable filter expression.
 *
 * One AST, two compilers:
 * - `toFragment` emits an `effect/sql` Fragment, so placeholders, escaping and
 *   dialects come from `Statement`'s compiler (Postgres for snapshots, SQLite
 *   in tests).
 * - `toPredicate` evaluates the same tree in memory (server fan-out and
 *   client-side joins), using SQL's three-valued logic so both agree on nulls.
 */
import { Schema } from "effect"
import type { Statement } from "effect/sql"

export type Json = string | number | boolean | null

export type CmpOp = "eq" | "neq" | "lt" | "lte" | "gt" | "gte"

export interface Col<A = unknown> {
  readonly _tag: "Col"
  readonly table: string
  readonly name: string
  /** phantom: the column's value type */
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

// ---------------------------------------------------------------------------
// Schema (wire format)
// ---------------------------------------------------------------------------

const ExprRef = Schema.suspend((): Schema.Codec<Expr> => ExprSchema)

export const ExprSchema: Schema.Codec<Expr> = Schema.Union([
  Schema.TaggedStruct("Col", { table: Schema.String, name: Schema.String }),
  Schema.TaggedStruct("Param", { name: Schema.String }),
  Schema.TaggedStruct("Lit", { value: Schema.NullOr(Schema.Union([Schema.String, Schema.Number, Schema.Boolean])) }),
  Schema.TaggedStruct("Cmp", {
    op: Schema.Literals(["eq", "neq", "lt", "lte", "gt", "gte"]),
    left: ExprRef,
    right: ExprRef
  }),
  Schema.TaggedStruct("In", { not: Schema.Boolean, col: ExprRef, values: Schema.Array(ExprRef) }),
  Schema.TaggedStruct("IsNull", { not: Schema.Boolean, col: ExprRef }),
  Schema.TaggedStruct("StartsWith", { col: ExprRef, prefix: ExprRef }),
  Schema.TaggedStruct("And", { args: Schema.Array(ExprRef) }),
  Schema.TaggedStruct("Or", { args: Schema.Array(ExprRef) }),
  Schema.TaggedStruct("Not", { arg: ExprRef })
]) as any

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

export type Operand<A> = Col<A> | Param<A> | (A & Json)

const isNode = (u: unknown): u is Col | Param =>
  typeof u === "object" && u !== null && "_tag" in u && (u._tag === "Col" || u._tag === "Param")

const operand = (u: unknown): Expr => (isNode(u) ? u : { _tag: "Lit", value: u as Json })

const cmp = (op: CmpOp) => <A>(left: Operand<A>, right: Operand<NoInfer<A>>): Expr => ({
  _tag: "Cmp",
  op,
  left: operand(left),
  right: operand(right)
})

export const col = <A>(table: string, name: string): Col<A> => ({ _tag: "Col", table, name })
export const param = <A>(name: string): Param<A> => ({ _tag: "Param", name })
export const lit = (value: Json): Expr => ({ _tag: "Lit", value })

export const eq = cmp("eq")
export const neq = cmp("neq")
export const lt = cmp("lt")
export const lte = cmp("lte")
export const gt = cmp("gt")
export const gte = cmp("gte")

export const in_ = <A>(c: Col<A>, values: ReadonlyArray<Operand<NoInfer<A>>>): Expr => ({
  _tag: "In",
  not: false,
  col: c,
  values: values.map(operand)
})
export const notIn = <A>(c: Col<A>, values: ReadonlyArray<Operand<NoInfer<A>>>): Expr => ({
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

// ---------------------------------------------------------------------------
// Transformations
// ---------------------------------------------------------------------------

const map = (e: Expr, f: (e: Expr) => Expr): Expr => {
  switch (e._tag) {
    case "Col":
    case "Param":
    case "Lit":
      return f(e)
    case "Cmp":
      return f({ ...e, left: map(e.left, f), right: map(e.right, f) })
    case "In":
      return f({ ...e, col: map(e.col, f), values: e.values.map((v) => map(v, f)) })
    case "IsNull":
      return f({ ...e, col: map(e.col, f) })
    case "StartsWith":
      return f({ ...e, col: map(e.col, f), prefix: map(e.prefix, f) })
    case "And":
    case "Or":
      return f({ ...e, args: e.args.map((a) => map(a, f)) })
    case "Not":
      return f({ ...e, arg: map(e.arg, f) })
  }
}

export class UnboundParam extends Schema.TaggedError<UnboundParam>()("UnboundParam", {
  name: Schema.String
}) {}

/** Replace every `Param` with a `Lit` from `params`. */
export const bind = (e: Expr, params: Readonly<Record<string, Json>>): Expr =>
  map(e, (n) => {
    if (n._tag !== "Param") return n
    if (!(n.name in params)) throw new UnboundParam({ name: n.name })
    return { _tag: "Lit", value: params[n.name] ?? null }
  })

/** Rename the table of every column, e.g. to retarget a shape's filter. */
export const retarget = (e: Expr, table: string): Expr =>
  map(e, (n) => (n._tag === "Col" ? { ...n, table } : n))

/**
 * Canonical form, used for shape identity: flatten nested and/or, then sort
 * their arguments so `and(a, b)` and `and(b, a)` hash the same.
 */
export const normalize = (e: Expr): Expr =>
  map(e, (n) => {
    if (n._tag !== "And" && n._tag !== "Or") return n
    const flat = n.args.flatMap((a) => (a._tag === n._tag ? (a as And | Or).args : [a]))
    const sorted = [...new Map(flat.map((a) => [JSON.stringify(a), a])).entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, a]) => a)
    return sorted.length === 1 ? sorted[0]! : { _tag: n._tag, args: sorted }
  })

/** Every column referenced, as `table.name`. */
export const columns = (e: Expr): ReadonlySet<string> => {
  const out = new Set<string>()
  map(e, (n) => {
    if (n._tag === "Col") out.add(`${n.table}.${n.name}`)
    return n
  })
  return out
}

// ---------------------------------------------------------------------------
// Compiler 1: Expr -> effect/sql Fragment
// ---------------------------------------------------------------------------

const SQL_OPS: Record<CmpOp, string> = { eq: "=", neq: "<>", lt: "<", lte: "<=", gt: ">", gte: ">=" }

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`)

const litValue = (e: Expr): Json => {
  if (e._tag !== "Lit") throw new Error(`Expected a bound literal, got ${e._tag}`)
  return e.value
}

/**
 * Compile a bound expression to a Fragment. Columns become `Identifier`
 * segments and literals become bound parameters; the dialect's compiler
 * handles quoting and placeholders.
 */
export const toFragment = (e: Expr, sql: Statement.Constructor): Statement.Fragment => {
  const go = (e: Expr): Statement.Fragment => {
    switch (e._tag) {
      case "Col":
        return sql`${sql(`${e.table}.${e.name}`)}`
      case "Lit":
        return typeof e.value === "boolean"
          // SQLite has no boolean type and its driver refuses to bind JS booleans.
          ? sql.onDialectOrElse({ sqlite: () => sql`${e.value ? 1 : 0}`, orElse: () => sql`${e.value}` })
          : sql`${e.value}`
      case "Param":
        throw new UnboundParam({ name: e.name })
      case "Cmp":
        return sql`${go(e.left)} ${sql.literal(SQL_OPS[e.op])} ${go(e.right)}`
      case "In":
        if (e.values.length === 0) return sql.literal(e.not ? "1=1" : "1=0")
        return sql`${go(e.col)} ${sql.literal(e.not ? "NOT IN" : "IN")} ${sql.in(e.values.map(litValue))}`
      case "IsNull":
        return sql`${go(e.col)} ${sql.literal(e.not ? "IS NOT NULL" : "IS NULL")}`
      case "StartsWith": {
        const prefix = litValue(e.prefix)
        if (prefix === null) return sql`${go(e.col)} = NULL` // unknown, like the predicate
        return sql.onDialectOrElse({
          // SQLite's LIKE is case-insensitive for ASCII; compare a prefix instead.
          sqlite: () => sql`substr(${go(e.col)}, 1, length(${prefix})) = ${prefix}`,
          orElse: () => sql`${go(e.col)} LIKE ${escapeLike(String(prefix)) + "%"}`
        })
      }
      case "And":
        return e.args.length === 0 ? sql.literal("1=1") : sql.and(e.args.map(go))
      case "Or":
        return e.args.length === 0 ? sql.literal("1=0") : sql.or(e.args.map(go))
      case "Not":
        return sql`NOT (${go(e.arg)})`
    }
  }
  return go(e)
}

// ---------------------------------------------------------------------------
// Compiler 2: Expr -> in-memory predicate (three-valued logic)
// ---------------------------------------------------------------------------

/** `env[table][column]`: one row per table alias. */
export type Env = Readonly<Record<string, object | undefined>>

type Tri = boolean | null

/**
 * Compare like Postgres `COLLATE "C"` and SQLite `BINARY`: by Unicode code
 * point (= UTF-8 byte order), not by UTF-16 code unit as JS `<` does.
 */
const compareText = (a: string, b: string): number => {
  const ai = a[Symbol.iterator]()
  const bi = b[Symbol.iterator]()
  while (true) {
    const x = ai.next()
    const y = bi.next()
    if (x.done) return y.done ? 0 : -1
    if (y.done) return 1
    const d = x.value.codePointAt(0)! - y.value.codePointAt(0)!
    if (d !== 0) return d
  }
}

const compare = (a: unknown, b: unknown): number => {
  if (typeof a === "string" && typeof b === "string") return compareText(a, b)
  const x = typeof a === "boolean" ? Number(a) : (a as number)
  const y = typeof b === "boolean" ? Number(b) : (b as number)
  return x < y ? -1 : x > y ? 1 : 0
}

/** Ordering for ORDER BY: same comparison as filters, nulls last (Postgres ASC default). */
export const compareValues = (a: unknown, b: unknown): number =>
  a === null || a === undefined ? (b === null || b === undefined ? 0 : 1) : b === null || b === undefined ? -1 : compare(a, b)

const applyOp = (op: CmpOp, d: number): boolean => {
  switch (op) {
    case "eq":
      return d === 0
    case "neq":
      return d !== 0
    case "lt":
      return d < 0
    case "lte":
      return d <= 0
    case "gt":
      return d > 0
    case "gte":
      return d >= 0
  }
}

export const toPredicate = (e: Expr): ((env: Env) => boolean) => {
  const value = (e: Expr, env: Env): unknown => {
    switch (e._tag) {
      case "Col":
        return (env[e.table] as Record<string, unknown> | undefined)?.[e.name] ?? null
      case "Lit":
        return e.value
      case "Param":
        throw new UnboundParam({ name: e.name })
      default:
        return test(e, env)
    }
  }
  const test = (e: Expr, env: Env): Tri => {
    switch (e._tag) {
      case "Col":
      case "Lit":
      case "Param": {
        const v = value(e, env)
        return v === null ? null : Boolean(v)
      }
      case "Cmp": {
        const l = value(e.left, env)
        const r = value(e.right, env)
        if (l === null || r === null) return null
        return applyOp(e.op, compare(l, r))
      }
      case "In": {
        if (e.values.length === 0) return e.not
        const v = value(e.col, env)
        if (v === null) return null
        let sawNull = false
        for (const c of e.values) {
          const x = value(c, env)
          if (x === null) sawNull = true
          else if (compare(v, x) === 0) return !e.not
        }
        return sawNull ? null : e.not
      }
      case "IsNull":
        return (value(e.col, env) === null) !== e.not
      case "StartsWith": {
        const v = value(e.col, env)
        const p = value(e.prefix, env)
        if (v === null || p === null) return null
        return String(v).startsWith(String(p))
      }
      case "And": {
        let sawNull = false
        for (const a of e.args) {
          const r = test(a, env)
          if (r === false) return false
          if (r === null) sawNull = true
        }
        return sawNull ? null : true
      }
      case "Or": {
        let sawNull = false
        for (const a of e.args) {
          const r = test(a, env)
          if (r === true) return true
          if (r === null) sawNull = true
        }
        return sawNull ? null : false
      }
      case "Not": {
        const r = test(e.arg, env)
        return r === null ? null : !r
      }
    }
  }
  // WHERE keeps only rows where the condition is TRUE
  return (env) => test(e, env) === true
}
