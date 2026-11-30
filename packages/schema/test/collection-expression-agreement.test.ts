import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Match } from "effect"
import { SqlClient } from "effect/sql"
import * as fc from "fast-check"
import * as CollectionExpression from "../src/platform/collection-expression/collection-expression.dsl.ts"
import {
  mapExpressionToFragment,
  mapExpressionToPredicate
} from "../src/platform/collection-expression/collection-expression.pure.map.ts"
import type { Expression as ExprNode } from "../src/platform/collection-expression/collection-expression.schema.ts"
import { PgTest } from "./pg.fixture.ts"

const texts = ["", "a", "A", "ab", "b", "%", "a_", "\\", "é", "", "😀", "a😀"]

const t = {
  a: CollectionExpression.col<number | null>("t", "a"),
  b: CollectionExpression.col<string | null>("t", "b"),
  c: CollectionExpression.col<boolean | null>("t", "c")
}

const builders = {
  eq: CollectionExpression.eq,
  neq: CollectionExpression.neq,
  lt: CollectionExpression.lt,
  lte: CollectionExpression.lte,
  gt: CollectionExpression.gt,
  gte: CollectionExpression.gte
}
const ops = ["eq", "neq", "lt", "lte", "gt", "gte"] as const
const equalities = ["eq", "neq"] as const

const leafArb: fc.Arbitrary<ExprNode> = fc.oneof(
  fc.tuple(fc.constantFrom(...ops), fc.integer({ min: -2, max: 2 })).map(([op, v]) => builders[op](t.a, v)),
  fc.tuple(fc.constantFrom(...ops), fc.constantFrom(...texts)).map(([op, v]) => builders[op](t.b, v)),
  fc.tuple(fc.constantFrom(...equalities), fc.boolean()).map(([op, v]) => builders[op](t.c, v)),
  fc.constantFrom(...ops).map((op) => builders[op](t.a, t.a)),
  fc
    .tuple(fc.array(fc.option(fc.integer({ min: -2, max: 2 }), { nil: null }), { maxLength: 3 }), fc.boolean())
    .map(([values, negated]) =>
      Match.value(negated).pipe(
        Match.when(true, () => CollectionExpression.isNotIn(t.a, values)),
        Match.orElse(() => CollectionExpression.isIn(t.a, values))
      )
    ),
  fc.tuple(fc.constantFrom(t.a, t.b, t.c), fc.boolean()).map(([c, negated]) =>
    Match.value(negated).pipe(
      Match.when(true, () => CollectionExpression.isNotNull(c)),
      Match.orElse(() => CollectionExpression.isNull(c))
    )
  ),
  fc.constantFrom(...texts).map((p) => CollectionExpression.startsWith(t.b, p))
)

const exprArb: fc.Arbitrary<ExprNode> = fc.letrec<{ e: ExprNode }>((tie) => ({
  e: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    leafArb,
    fc.array(tie("e"), { maxLength: 3 }).map((xs) => CollectionExpression.and(...xs)),
    fc.array(tie("e"), { maxLength: 3 }).map((xs) => CollectionExpression.or(...xs)),
    tie("e").map(CollectionExpression.not)
  )
})).e

const rows = fc
  .sample(
    fc.record({
      a: fc.option(fc.integer({ min: -2, max: 2 }), { nil: null }),
      b: fc.option(fc.constantFrom(...texts), { nil: null }),
      c: fc.option(fc.boolean(), { nil: null })
    }),
    { numRuns: 80, seed: 42 }
  )
  .map((r, i) => ({ id: i + 1, ...r }))

const exprs = fc.sample(exprArb, { numRuns: 500, seed: 7 })

const seed = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql.onDialectOrElse({
    pg: () => sql`CREATE TEMP TABLE t (id int PRIMARY KEY, a int, b text COLLATE "C", c boolean)`,
    orElse: () => sql`CREATE TABLE t (id INTEGER PRIMARY KEY, a INTEGER, b TEXT, c INTEGER)`
  })
  for (const r of rows) {
    const bit = Match.value(r.c).pipe(
      Match.when(null, () => null),
      Match.orElse((b) => Number(b))
    )
    const c = sql.onDialectOrElse({ pg: () => r.c, orElse: () => bit })
    yield* sql`INSERT INTO t ${sql.insert({ ...r, c })}`
  }
})

const select = (expr: ExprNode) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const out = yield* sql<{ id: number }>`SELECT id FROM t WHERE ${mapExpressionToFragment({ expr, sql })} ORDER BY id`
    return out.map((r) => Number(r.id))
  })

const inMemory = (expr: ExprNode) => {
  const keep = mapExpressionToPredicate({ expr })
  return rows.filter((r) => keep({ t: r })).map((r) => r.id)
}

const disagreements = Effect.gen(function* () {
  yield* seed
  const found: Array<string> = []
  for (const expr of exprs) {
    const db = yield* select(expr)
    if (JSON.stringify(db) !== JSON.stringify(inMemory(expr))) {
      found.push(JSON.stringify(expr))
    }
  }
  return found
})

const agreesOn = (layer: Layer.Layer<SqlClient.SqlClient, unknown>) =>
  disagreements.pipe(Effect.provide(layer as Layer.Layer<SqlClient.SqlClient>), Effect.scoped)

describe("Expression compilers agree", () => {
  it.effect("Postgres returns the rows toPredicate keeps", () =>
    Effect.gen(function* () {
      // Arrange
      const database = PgTest
      // Act
      const found = yield* agreesOn(database)
      // Assert
      assert.deepStrictEqual(found.slice(0, 3), [])
    })
  )

  it.effect("SQLite returns the rows toPredicate keeps", () =>
    Effect.gen(function* () {
      // Arrange
      const database = SqliteClient.layer({ filename: ":memory:" })
      // Act
      const found = yield* agreesOn(database)
      // Assert
      assert.deepStrictEqual(found.slice(0, 3), [])
    })
  )
})
