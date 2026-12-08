import { mapExpressionToPredicate } from "@warp/schema/collection-expression-map"
import { getComparison } from "@warp/schema/collection-expression-pure"
import type { Col, EnvSchema, Expression } from "@warp/schema/collection-expression-schema"
import { Match, Predicate } from "effect"
import type { Plan } from "./collection-query.dsl.ts"

type Env = Readonly<Record<string, unknown>>

const getField = ({ value, field }: { readonly value: unknown; readonly field: string }): unknown =>
  Match.value(value).pipe(
    Match.when(Predicate.hasProperty(field), (record) => record[field]),
    Match.orElse(() => undefined)
  )

const getValueAt = ({ env, column }: { readonly env: Env; readonly column: Col }) =>
  getField({ value: env[column.table], field: column.name })

const getPredicate = ({ expr }: { readonly expr: Expression }): ((env: typeof EnvSchema.Type) => boolean) =>
  mapExpressionToPredicate({ expr })

const getEquiJoinKey = ({
  on,
  alias
}: {
  readonly on: Expression
  readonly alias: string
}): { readonly bound: Col; readonly joined: string } | undefined => {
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

const getIndex = ({ rows, column }: { readonly rows: ReadonlyArray<unknown>; readonly column: string }) => {
  const index = new Map<string, Array<unknown>>()
  for (const row of rows) {
    const value = getField({ value: row, field: column })
    if (value === null || value === undefined) {
      continue
    }
    const key = JSON.stringify(value)
    index.set(key, [...(index.get(key) ?? []), row])
  }
  return index
}

const getJoined = ({
  envs,
  step,
  rows
}: {
  readonly envs: ReadonlyArray<Env>
  readonly step: Plan["steps"][number]
  readonly rows: ReadonlyArray<unknown>
}): ReadonlyArray<Env> => {
  const on = step.on
  if (on === undefined) {
    return envs.flatMap((env) => rows.map((row) => ({ ...env, [step.alias]: row })))
  }
  const key = getEquiJoinKey({ on, alias: step.alias })
  const matches = getPredicate({ expr: on })
  const index = Match.value(key).pipe(
    Match.when(undefined, () => undefined),
    Match.orElse((k) => getIndex({ rows, column: k.joined }))
  )
  const candidatesFor = (env: Env) => {
    if (key === undefined || index === undefined) {
      return rows.filter((row) => matches({ ...env, [step.alias]: row }))
    }
    return index.get(JSON.stringify(getValueAt({ env, column: key.bound }) ?? null)) ?? []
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
    envs = getJoined({ envs, step, rows: snapshots[i + 1] ?? [] })
  })
  const keep = plan.where.map((expr) => getPredicate({ expr }))
  const kept = envs.filter((env) => keep.every((test) => test(env)))
  const sorted = kept.toSorted((a, b) =>
    plan.order.reduce(
      (d, column) =>
        d || getComparison({ left: getValueAt({ env: a, column }), right: getValueAt({ env: b, column }) }),
      0
    )
  )
  return sorted.map((env) => plan.select(env as never) as Out)
}
