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

const composeNodes = ({ e, f }: { readonly e: Expression; readonly f: (e: Expression) => Expression }): Expression => {
  switch (e._tag) {
    case "Col":
    case "Param":
    case "Lit":
      return f(e)
    case "Cmp":
      return f({ ...e, left: composeNodes({ e: e.left, f }), right: composeNodes({ e: e.right, f }) })
    case "In":
      return f({ ...e, col: composeNodes({ e: e.col, f }), values: e.values.map((v) => composeNodes({ e: v, f })) })
    case "IsNull":
      return f({ ...e, col: composeNodes({ e: e.col, f }) })
    case "StartsWith":
      return f({ ...e, col: composeNodes({ e: e.col, f }), prefix: composeNodes({ e: e.prefix, f }) })
    case "And":
    case "Or":
      return f({ ...e, args: e.args.map((a) => composeNodes({ e: a, f })) })
    case "Not":
      return f({ ...e, arg: composeNodes({ e: e.arg, f }) })
  }
}

export const getColumns = ({ expr }: typeof ExpressionInputSchema.Type): ReadonlySet<string> => {
  const out = new Set<string>()
  composeNodes({
    e: expr,
    f: (n) => {
      if (n._tag === "Col") {
        out.add(`${n.table}.${n.name}`)
      }
      return n
    }
  })
  return out
}

export const composeBound = ({ expr, params }: typeof ComposeBoundInputSchema.Type): Expression =>
  composeNodes({
    e: expr,
    f: (n) => {
      if (n._tag !== "Param") {
        return n
      }
      if (!(n.name in params)) {
        throw new UnboundParam({ name: n.name })
      }
      return { _tag: "Lit", value: params[n.name] ?? null }
    }
  })

const getKeyOrder = ({
  a: [a],
  b: [b]
}: {
  readonly a: readonly [string, Expression]
  readonly b: readonly [string, Expression]
}) =>
  Match.value({ before: a < b, after: a > b }).pipe(
    Match.when({ before: true }, () => -1),
    Match.when({ after: true }, () => 1),
    Match.orElse(() => 0)
  )

export const composeNormalized = ({ expr }: typeof ExpressionInputSchema.Type): Expression =>
  composeNodes({
    e: expr,
    f: (n) => {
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
        .toSorted((a, b) => getKeyOrder({ a, b }))
        .map(([, a]) => a)
      return Match.value(sorted.length === 1).pipe(
        Match.when(true, () => sorted[0]!),
        Match.orElse((): Expression => ({ _tag: n._tag, args: sorted }))
      )
    }
  })

const getTextComparison = ({ a, b }: { readonly a: string; readonly b: string }): number => {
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

const getNumber = ({ u }: { readonly u: unknown }): number =>
  Match.value(u).pipe(
    Match.when(Predicate.isBoolean, (b) => Number(b)),
    Match.orElse((n) => n as number)
  )

const getDefinedComparison = ({ a, b }: { readonly a: unknown; readonly b: unknown }): number => {
  if (Predicate.isString(a) && Predicate.isString(b)) {
    return getTextComparison({ a, b })
  }
  const x = getNumber({ u: a })
  const y = getNumber({ u: b })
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
    Match.orElse(() => getDefinedComparison({ a: left, b: right }))
  )
