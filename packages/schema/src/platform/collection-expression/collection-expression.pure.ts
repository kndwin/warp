import { Match, Predicate } from "effect"
import {
  type And,
  type ComposeBoundInputSchema,
  type Expression,
  type ExpressionInputSchema,
  type GetComparisonInputSchema,
  type Or,
  UnboundParam
} from "./collection-expression.schema.ts"

const mapNodes = (e: Expression, f: (e: Expression) => Expression): Expression => {
  switch (e._tag) {
    case "Col":
    case "Param":
    case "Lit":
      return f(e)
    case "Cmp":
      return f({ ...e, left: mapNodes(e.left, f), right: mapNodes(e.right, f) })
    case "In":
      return f({ ...e, col: mapNodes(e.col, f), values: e.values.map((v) => mapNodes(v, f)) })
    case "IsNull":
      return f({ ...e, col: mapNodes(e.col, f) })
    case "StartsWith":
      return f({ ...e, col: mapNodes(e.col, f), prefix: mapNodes(e.prefix, f) })
    case "And":
    case "Or":
      return f({ ...e, args: e.args.map((a) => mapNodes(a, f)) })
    case "Not":
      return f({ ...e, arg: mapNodes(e.arg, f) })
  }
}

export const getColumns = ({ expr }: typeof ExpressionInputSchema.Type): ReadonlySet<string> => {
  const out = new Set<string>()
  mapNodes(expr, (n) => {
    if (n._tag === "Col") {
      out.add(`${n.table}.${n.name}`)
    }
    return n
  })
  return out
}

export const composeBound = ({ expr, params }: typeof ComposeBoundInputSchema.Type): Expression =>
  mapNodes(expr, (n) => {
    if (n._tag !== "Param") {
      return n
    }
    if (!(n.name in params)) {
      throw new UnboundParam({ name: n.name })
    }
    return { _tag: "Lit", value: params[n.name] ?? null }
  })

const byKey = ([a]: readonly [string, Expression], [b]: readonly [string, Expression]) =>
  Match.value({ before: a < b, after: a > b }).pipe(
    Match.when({ before: true }, () => -1),
    Match.when({ after: true }, () => 1),
    Match.orElse(() => 0)
  )

export const composeNormalized = ({ expr }: typeof ExpressionInputSchema.Type): Expression =>
  mapNodes(expr, (n) => {
    if (n._tag !== "And" && n._tag !== "Or") {
      return n
    }
    const flat = n.args.flatMap((a) =>
      Match.value(a._tag === n._tag).pipe(
        Match.when(true, () => (a as And | Or).args),
        Match.orElse(() => [a])
      )
    )
    const sorted = [...new Map(flat.map((a) => [JSON.stringify(a), a] as const)).entries()]
      .toSorted(byKey)
      .map(([, a]) => a)
    return Match.value(sorted.length === 1).pipe(
      Match.when(true, () => sorted[0]!),
      Match.orElse((): Expression => ({ _tag: n._tag, args: sorted }))
    )
  })

const compareText = (a: string, b: string): number => {
  const ai = a[Symbol.iterator]()
  const bi = b[Symbol.iterator]()
  while (true) {
    const x = ai.next()
    const y = bi.next()
    if (x.done && y.done) {
      return 0
    }
    if (x.done) {
      return -1
    }
    if (y.done) {
      return 1
    }
    const d = x.value.codePointAt(0)! - y.value.codePointAt(0)!
    if (d !== 0) {
      return d
    }
  }
}

const toNumber = (u: unknown): number =>
  Match.value(u).pipe(
    Match.when(Predicate.isBoolean, (b) => Number(b)),
    Match.orElse((n) => n as number)
  )

const compareDefined = (a: unknown, b: unknown): number => {
  if (Predicate.isString(a) && Predicate.isString(b)) {
    return compareText(a, b)
  }
  const x = toNumber(a)
  const y = toNumber(b)
  if (x < y) {
    return -1
  }
  if (x > y) {
    return 1
  }
  return 0
}

export const getComparison = ({ left, right }: typeof GetComparisonInputSchema.Type): number =>
  Match.value({ leftMissing: Predicate.isNullish(left), rightMissing: Predicate.isNullish(right) }).pipe(
    Match.when({ leftMissing: true, rightMissing: true }, () => 0),
    Match.when({ leftMissing: true }, () => 1),
    Match.when({ rightMissing: true }, () => -1),
    Match.orElse(() => compareDefined(left, right))
  )
