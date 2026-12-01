import { mapExpressionToPredicate } from "@warp/schema/collection-expression-map"
import { getComparison } from "@warp/schema/collection-expression-pure"
import type { Col, EnvSchema, Expression } from "@warp/schema/collection-expression-schema"
import { Match, Predicate } from "effect"
import type { Plan } from "./collection-query.dsl.ts"

type Env = Readonly<Record<string, unknown>>

const fieldOf = (value: unknown, field: string): unknown =>
  Match.value(value).pipe(
    Match.when(Predicate.hasProperty(field), (record) => record[field]),
    Match.orElse(() => undefined)
  )

const valueAt = (env: Env, column: Col) => fieldOf(env[column.table], column.name)

const predicateOf = (expr: Expression): ((env: typeof EnvSchema.Type) => boolean) => mapExpressionToPredicate({ expr })

const equiJoinKey = (on: Expression, alias: string): { readonly bound: Col; readonly joined: string } | undefined => {
  if (on._tag !== "Cmp" || on.op !== "eq" || on.left._tag !== "Col" || on.right._tag !== "Col") {
    return undefined
  }
  if (on.right.table === alias && on.left.table !== alias) {
    return { bound: on.left, joined: on.right.name }
  }
  if (on.left.table === alias && on.right.table !== alias) {
    return { bound: on.right, joined: on.left.name }
  }
  return undefined
}

const indexBy = (rows: ReadonlyArray<unknown>, column: string) => {
  const index = new Map<string, Array<unknown>>()
  for (const row of rows) {
    const value = fieldOf(row, column)
    if (value === null || value === undefined) {
      continue
    }
    const key = JSON.stringify(value)
    index.set(key, [...(index.get(key) ?? []), row])
  }
  return index
}

const joinStep = (
  envs: ReadonlyArray<Env>,
  step: Plan["steps"][number],
  rows: ReadonlyArray<unknown>
): ReadonlyArray<Env> => {
  const on = step.on
  if (on === undefined) {
    return envs.flatMap((env) => rows.map((row) => ({ ...env, [step.alias]: row })))
  }
  const key = equiJoinKey(on, step.alias)
  const matches = predicateOf(on)
  const index = Match.value(key).pipe(
    Match.when(undefined, () => undefined),
    Match.orElse((k) => indexBy(rows, k.joined))
  )
  const candidatesFor = (env: Env) => {
    if (key === undefined || index === undefined) {
      return rows.filter((row) => matches({ ...env, [step.alias]: row }))
    }
    return index.get(JSON.stringify(valueAt(env, key.bound) ?? null)) ?? []
  }
  return envs.flatMap((env) => {
    const candidates = candidatesFor(env)
    if (candidates.length === 0 && step.kind === "left") {
      return [{ ...env, [step.alias]: undefined }]
    }
    return candidates.map((row) => ({ ...env, [step.alias]: row }))
  })
}

export const getRows = <Out>({
  plan,
  snapshots
}: {
  readonly plan: Plan
  readonly snapshots: ReadonlyArray<ReadonlyArray<unknown>>
}): ReadonlyArray<Out> => {
  const [first, ...rest] = plan.steps
  if (first === undefined) {
    return []
  }
  let envs: ReadonlyArray<Env> = (snapshots[0] ?? []).map((row) => ({ [first.alias]: row }))
  rest.forEach((step, i) => {
    envs = joinStep(envs, step, snapshots[i + 1] ?? [])
  })
  const keep = plan.where.map(predicateOf)
  const kept = envs.filter((env) => keep.every((test) => test(env)))
  const sorted = kept.toSorted((a, b) =>
    plan.order.reduce((d, column) => d || getComparison({ left: valueAt(a, column), right: valueAt(b, column) }), 0)
  )
  return sorted.map((env) => plan.select(env as never) as Out)
}
