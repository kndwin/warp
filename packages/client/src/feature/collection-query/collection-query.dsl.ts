import * as CollectionExpression from "@warp/schema/collection-expression"
import type { Col, Expression } from "@warp/schema/collection-expression-schema"
import { Match, Pipeable, Predicate, Stream, SubscriptionRef } from "effect"
import type { Collection } from "../../platform/collection/collection.make.ts"
import type { StatusSchema } from "../../platform/collection/collection.schema.ts"
import { getRows } from "./collection-query.pure.ts"

export interface Step {
  readonly alias: string
  readonly source: Source<unknown>
  readonly kind: "from" | "inner" | "left"
  readonly on: Expression | undefined
}

export interface Plan {
  readonly steps: ReadonlyArray<Step>
  readonly where: ReadonlyArray<Expression>
  readonly order: ReadonlyArray<Col>
  readonly select: (env: never) => unknown
}

export interface Query<Env, Out> extends Pipeable.Pipeable {
  readonly "~plan": Plan
  readonly "~types"?: { readonly env: Env; readonly out: Out }
}

export type Source<Row> = Collection<Row, any, any> | Query<any, Row>

export type RowOf<S> = S extends Query<any, infer Out> ? Out : S extends Collection<infer Row, any, any> ? Row : never

export type Columns<Env> = { readonly [K in keyof Env & string]: CollectionExpression.Columns<NonNullable<Env[K]>> }

export interface Result<Out> {
  readonly status: typeof StatusSchema.Type
  readonly rows: ReadonlyArray<Out>
}

const makeQuery = <Env, Out>(plan: Plan): Query<Env, Out> => ({
  "~plan": plan,
  pipe() {
    return Pipeable.pipeArguments(this, arguments)
  }
})

const columns = <Env>(): Columns<Env> =>
  new Proxy({} as Columns<Env>, { get: (_, alias) => CollectionExpression.columns(String(alias)) })

const single = <S>(source: { readonly [alias: string]: S }): readonly [string, S] => {
  const entries = Object.entries(source)
  if (entries.length !== 1) {
    throw new Error(`a CollectionQuery source takes one alias, got ${entries.length}`)
  }
  return entries[0]!
}

export const from = <const A extends string, S extends Source<any>>(source: { readonly [K in A]: S }): Query<
  { readonly [K in A]: RowOf<S> },
  { readonly [K in A]: RowOf<S> }
> => {
  const [alias, s] = single<Source<unknown>>(source)
  return makeQuery({
    steps: [{ alias, source: s, kind: "from", on: undefined }],
    where: [],
    order: [],
    select: (env) => env
  })
}

const join =
  (kind: "inner" | "left") =>
  (source: { readonly [alias: string]: Source<unknown> }, on: (columns: never) => Expression) =>
  (query: Query<any, any>): Query<never, never> => {
    const [alias, s] = single(source)
    const plan = query["~plan"]
    return makeQuery({ ...plan, steps: [...plan.steps, { alias, source: s, kind, on: on(columns() as never) }] })
  }

export const innerJoin =
  <const A extends string, S extends Source<any>, Env>(
    source: { readonly [K in A]: S },
    on: (columns: Columns<Env & { readonly [K in A]: RowOf<S> }>) => Expression
  ) =>
  (query: Query<Env, Env>): Query<Env & { readonly [K in A]: RowOf<S> }, Env & { readonly [K in A]: RowOf<S> }> =>
    join("inner")(source, on as (columns: never) => Expression)(query)

export const leftJoin =
  <const A extends string, S extends Source<any>, Env>(
    source: { readonly [K in A]: S },
    on: (columns: Columns<Env & { readonly [K in A]: RowOf<S> }>) => Expression
  ) =>
  (
    query: Query<Env, Env>
  ): Query<Env & { readonly [K in A]: RowOf<S> | undefined }, Env & { readonly [K in A]: RowOf<S> | undefined }> =>
    join("left")(source, on as (columns: never) => Expression)(query)

export const where =
  <Env>(predicate: (columns: Columns<Env>) => Expression) =>
  <Out>(query: Query<Env, Out>): Query<Env, Out> => {
    const plan = query["~plan"]
    return makeQuery({ ...plan, where: [...plan.where, predicate(columns<Env>())] })
  }

export const orderBy =
  <Env>(order: (columns: Columns<Env>) => ReadonlyArray<Col>) =>
  <Out>(query: Query<Env, Out>): Query<Env, Out> => {
    const plan = query["~plan"]
    return makeQuery({ ...plan, order: [...plan.order, ...order(columns<Env>())] })
  }

export const select =
  <Env, Out>(project: (env: Env) => Out) =>
  (query: Query<Env, Env>): Query<Env, Out> =>
    makeQuery({ ...query["~plan"], select: project as (env: never) => unknown })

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

const changesOf = (source: Source<unknown>): Stream.Stream<Result<unknown>> => {
  if (Predicate.hasProperty(source, "~plan")) {
    return stream(source as Query<unknown, unknown>)
  }
  const collection = source as Collection<unknown, any, any>
  return Stream.zipLatestAll(SubscriptionRef.changes(collection.rows), SubscriptionRef.changes(collection.status)).pipe(
    Stream.map(([rows, status]) => ({ status, rows: [...rows.values()] }))
  )
}

export const stream = <Env, Out>(query: Query<Env, Out>): Stream.Stream<Result<Out>> => {
  const plan = query["~plan"]
  return Stream.zipLatestAll(...plan.steps.map((step) => changesOf(step.source))).pipe(
    Stream.map((results) => ({
      status: worst(results.map((r) => r.status)),
      rows: getRows<Out>({ plan, snapshots: results.map((r) => r.rows) })
    }))
  )
}
