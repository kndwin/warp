/**
 * Client-side queries over collections, using the same Expr AST and
 * `toPredicate` compiler as shapes. Joins run in memory, so a durable-stream
 * collection can be joined with a query collection.
 *
 * v1 recomputes the whole result when any source changes.
 */
import { Stream, SubscriptionRef } from "effect"
import * as Expr from "../schema/Expr.ts"
import * as Table from "../schema/Table.ts"
import type { Collection, Status } from "./Collection.ts"

type AnyCollection = Collection<any, any, any>
type RowOf<C> = C extends Collection<infer R, any, any> ? R : never

export interface Query<FA extends string, F extends AnyCollection, JA extends string, J extends AnyCollection, Out> {
  readonly from: { readonly [K in FA]: F }
  readonly join?: {
    readonly with: { readonly [K in JA]: J }
    readonly on: (c: Cols<FA, F, JA, J>) => Expr.Expr
    /** `left` keeps unmatched rows, with the joined alias undefined. */
    readonly kind?: "inner" | "left"
  }
  readonly where?: (c: Cols<FA, F, JA, J>) => Expr.Expr
  readonly orderBy?: (c: Cols<FA, F, JA, J>) => ReadonlyArray<Expr.Col>
  readonly select: (row: Env<FA, F, JA, J>) => Out
}

type Cols<FA extends string, F, JA extends string, J> =
  & { readonly [K in FA]: Table.Cols<RowOf<F>> }
  & { readonly [K in JA]: Table.Cols<RowOf<J>> }

type Env<FA extends string, F, JA extends string, J> =
  & { readonly [K in FA]: RowOf<F> }
  & { readonly [K in JA]: RowOf<J> | undefined }

export interface Result<Out> {
  readonly status: Status
  readonly rows: ReadonlyArray<Out>
}

const worst = (statuses: ReadonlyArray<Status>): Status =>
  statuses.includes("error") ? "error" : statuses.includes("loading") ? "loading" : "ready"

/** `eq(a.x, b.y)` across the two aliases → join keys for a hash join. */
const equiJoinKeys = (on: Expr.Expr, fromAlias: string, joinAlias: string) => {
  if (on._tag !== "Cmp" || on.op !== "eq" || on.left._tag !== "Col" || on.right._tag !== "Col") return undefined
  const { left, right } = on
  if (left.table === fromAlias && right.table === joinAlias) return { from: left.name, join: right.name }
  if (left.table === joinAlias && right.table === fromAlias) return { from: right.name, join: left.name }
  return undefined
}

export const make = <
  const FA extends string,
  F extends AnyCollection,
  Out,
  const JA extends string = never,
  J extends AnyCollection = never
>(query: Query<FA, F, JA, J, Out>): Stream.Stream<Result<Out>> => {
  const [fromAlias, from] = Object.entries(query.from)[0] as [string, AnyCollection]
  const [joinAlias, join] = query.join ? (Object.entries(query.join.with)[0] as [string, AnyCollection]) : [undefined, undefined]

  const cols = new Proxy({} as Cols<FA, F, JA, J>, { get: (_, alias) => Table.colsFor(String(alias)) })
  const where = query.where ? Expr.toPredicate(query.where(cols)) : undefined
  const on = query.join ? query.join.on(cols) : undefined
  const onPredicate = on ? Expr.toPredicate(on) : undefined
  const keys = on && joinAlias ? equiJoinKeys(on, fromAlias, joinAlias) : undefined
  const order = query.orderBy?.(cols) ?? []
  const left = query.join?.kind === "left"

  const compute = (fromRows: ReadonlyMap<string, unknown>, joinRows: ReadonlyMap<string, unknown>): ReadonlyArray<Out> => {
    // Hash join on equality, nested loop otherwise.
    const index = new Map<string, Array<unknown>>()
    if (keys) {
      for (const r of joinRows.values()) {
        const v = (r as Record<string, unknown>)[keys.join]
        if (v === null || v === undefined) continue // NULL never equals anything
        const k = JSON.stringify(v)
        const bucket = index.get(k)
        if (bucket) bucket.push(r)
        else index.set(k, [r])
      }
    }
    const envs: Array<Record<string, unknown>> = []
    for (const l of fromRows.values()) {
      if (!joinAlias) {
        envs.push({ [fromAlias]: l })
        continue
      }
      const candidates = keys
        ? index.get(JSON.stringify((l as Record<string, unknown>)[keys.from] ?? null)) ?? []
        : [...joinRows.values()].filter((r) => onPredicate!({ [fromAlias]: l as object, [joinAlias]: r as object }))
      if (candidates.length === 0 && left) envs.push({ [fromAlias]: l, [joinAlias]: undefined })
      for (const r of candidates) envs.push({ [fromAlias]: l, [joinAlias]: r })
    }
    const kept = where ? envs.filter((e) => where(e as Expr.Env)) : envs
    if (order.length > 0) {
      const val = (e: Record<string, unknown>, c: Expr.Col) => (e[c.table] as Record<string, unknown> | undefined)?.[c.name]
      kept.sort((a, b) => {
        for (const c of order) {
          const d = Expr.compareValues(val(a, c), val(b, c))
          if (d !== 0) return d
        }
        return 0
      })
    }
    return kept.map((e) => query.select(e as Env<FA, F, JA, J>))
  }

  const empty = Stream.succeed<ReadonlyMap<string, unknown>>(new Map())
  const ready = Stream.succeed<Status>("ready")
  return Stream.zipLatestAll(
    SubscriptionRef.changes(from.rows),
    join ? SubscriptionRef.changes(join.rows) : empty,
    SubscriptionRef.changes(from.status),
    join ? SubscriptionRef.changes(join.status) : ready
  ).pipe(
    Stream.map(([f, j, fs, js]) => ({ status: worst([fs, js]), rows: compute(f, j) }))
  )
}
