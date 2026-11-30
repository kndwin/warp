import * as CollectionExpression from "@warp/schema/collection-expression"
import type { Col, EnvSchema, Expression } from "@warp/schema/collection-expression-schema"
import { mapExpressionToPredicate } from "@warp/schema/collection-expression-map"
import { getComparison } from "@warp/schema/collection-expression-pure"
import { Match, Predicate, Stream, SubscriptionRef } from "effect"
import type { Collection } from "../../platform/collection/collection.make.ts"
import type { StatusSchema } from "../../platform/collection/collection.schema.ts"

type AnyCollection = Collection<any, any, any>
type RowOf<C> = C extends Collection<infer R, any, any> ? R : never

type Cols<FA extends string, F, JA extends string, J> = {
  readonly [K in FA]: CollectionExpression.Columns<RowOf<F>>
} & {
  readonly [K in JA]: CollectionExpression.Columns<RowOf<J>>
}

type Env2<FA extends string, F, JA extends string, J> = { readonly [K in FA]: RowOf<F> } & {
  readonly [K in JA]: RowOf<J> | undefined
}

export interface Query<FA extends string, F extends AnyCollection, JA extends string, J extends AnyCollection, Out> {
  readonly from: { readonly [K in FA]: F }
  readonly join?: {
    readonly with: { readonly [K in JA]: J }
    readonly on: (c: Cols<FA, F, JA, J>) => Expression
    readonly kind?: "inner" | "left"
  }
  readonly where?: (c: Cols<FA, F, JA, J>) => Expression
  readonly orderBy?: (c: Cols<FA, F, JA, J>) => ReadonlyArray<Col>
  readonly select: (row: Env2<FA, F, JA, J>) => Out
}

export interface Result<Out> {
  readonly status: typeof StatusSchema.Type
  readonly rows: ReadonlyArray<Out>
}

const fieldOf = (value: unknown, field: string): unknown =>
  Match.value(value).pipe(
    Match.when(Predicate.hasProperty(field), (record) => record[field]),
    Match.orElse(() => undefined)
  )

const worst = (statuses: ReadonlyArray<typeof StatusSchema.Type>): typeof StatusSchema.Type =>
  Match.value({
    error: statuses.includes("error"),
    loading: statuses.includes("loading"),
    cached: statuses.includes("cached")
  }).pipe(
    Match.when({ error: true }, (): typeof StatusSchema.Type => "error"),
    Match.when({ loading: true }, (): typeof StatusSchema.Type => "loading"),
    Match.when({ cached: true }, (): typeof StatusSchema.Type => "cached"),
    Match.orElse((): typeof StatusSchema.Type => "ready")
  )

const equiJoinKeys = (on: Expression, fromAlias: string, joinAlias: string) => {
  if (on._tag !== "Cmp" || on.op !== "eq" || on.left._tag !== "Col" || on.right._tag !== "Col") {
    return undefined
  }
  const { left, right } = on
  if (left.table === fromAlias && right.table === joinAlias) {
    return { from: left.name, join: right.name }
  }
  if (left.table === joinAlias && right.table === fromAlias) {
    return { from: right.name, join: left.name }
  }
  return undefined
}

const indexBy = (rows: Iterable<unknown>, column: string) => {
  const index = new Map<string, Array<unknown>>()
  for (const r of rows) {
    const v = fieldOf(r, column)
    if (v === null || v === undefined) {
      continue
    }
    const key = JSON.stringify(v)
    index.set(key, [...(index.get(key) ?? []), r])
  }
  return index
}

const valueAt = (e: Record<string, unknown>, c: Col) => fieldOf(e[c.table], c.name)

const predicateOf = (expr: Expression | undefined): ((env: typeof EnvSchema.Type) => boolean) => {
  if (expr === undefined) {
    return () => true
  }
  return mapExpressionToPredicate({ expr })
}

export const make = <
  const FA extends string,
  F extends AnyCollection,
  Out,
  const JA extends string = never,
  J extends AnyCollection = never
>(
  query: Query<FA, F, JA, J, Out>
): Stream.Stream<Result<Out>> => {
  const [fromAlias, from] = Object.entries(query.from)[0] as [string, AnyCollection]
  const joined = Object.entries(query.join?.with ?? {})[0] as [string, AnyCollection] | undefined
  const joinAlias = joined?.[0]
  const cols = new Proxy({} as Cols<FA, F, JA, J>, { get: (_, alias) => CollectionExpression.columns(String(alias)) })
  const where = predicateOf(query.where?.(cols))
  const on = query.join?.on(cols)
  const onPredicate = predicateOf(on)
  const keys = (() => {
    if (on === undefined || joinAlias === undefined) {
      return undefined
    }
    return equiJoinKeys(on, fromAlias, joinAlias)
  })()
  const order = query.orderBy?.(cols) ?? []
  const left = query.join?.kind === "left"

  const candidatesFor = (l: unknown, joinRows: ReadonlyMap<string, unknown>, index: Map<string, Array<unknown>>) =>
    Match.value(keys).pipe(
      Match.when(undefined, () =>
        [...joinRows.values()].filter((r) => onPredicate({ [fromAlias]: l, [joinAlias!]: r }))
      ),
      Match.orElse((k) => index.get(JSON.stringify(fieldOf(l, k.from) ?? null)) ?? [])
    )

  const compute = (fromRows: ReadonlyMap<string, unknown>, joinRows: ReadonlyMap<string, unknown>) => {
    const index = Match.value(keys).pipe(
      Match.when(undefined, () => new Map<string, Array<unknown>>()),
      Match.orElse((k) => indexBy(joinRows.values(), k.join))
    )
    const envs: Array<Record<string, unknown>> = []
    for (const l of fromRows.values()) {
      if (joinAlias === undefined) {
        envs.push({ [fromAlias]: l })
        continue
      }
      const candidates = candidatesFor(l, joinRows, index)
      if (candidates.length === 0 && left) {
        envs.push({ [fromAlias]: l, [joinAlias]: undefined })
      }
      for (const r of candidates) {
        envs.push({ [fromAlias]: l, [joinAlias]: r })
      }
    }
    const kept = envs.filter((e) => where(e as typeof EnvSchema.Type))
    kept.sort((a, b) => order.reduce((d, c) => d || getComparison({ left: valueAt(a, c), right: valueAt(b, c) }), 0))
    return kept.map((e) => query.select(e as Env2<FA, F, JA, J>))
  }

  const empty = Stream.succeed<ReadonlyMap<string, unknown>>(new Map())
  const ready = Stream.succeed<typeof StatusSchema.Type>("ready")
  return Stream.zipLatestAll(
    SubscriptionRef.changes(from.rows),
    Match.value(joined).pipe(
      Match.when(undefined, () => empty),
      Match.orElse(([, c]) => SubscriptionRef.changes(c.rows))
    ),
    SubscriptionRef.changes(from.status),
    Match.value(joined).pipe(
      Match.when(undefined, () => ready),
      Match.orElse(([, c]) => SubscriptionRef.changes(c.status))
    )
  ).pipe(Stream.map(([f, j, fs, js]) => ({ status: worst([fs, js]), rows: compute(f, j) })))
}
