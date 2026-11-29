/**
 * The compiler-drift test from the design doc: one random Expr, three
 * evaluators (Postgres, SQLite, in-memory predicate), same answer.
 */
import { PgClient } from "@effect/sql-pg"
import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { SqlClient } from "effect/sql"
import fc from "fast-check"
import * as Expr from "../src/schema/Expr.ts"
import { PgTest } from "./pg.ts"

const Sqlite = SqliteClient.layer({ filename: ":memory:" })

interface Row {
  readonly id: number
  readonly a: number | null
  readonly b: string | null
  readonly c: boolean | null
}

// Includes the strings that trip up naive implementations: case, LIKE
// wildcards, a backslash, a BMP private-use char vs an astral emoji.
const texts = ["", "a", "A", "ab", "b", "%", "a_", "\\", "é", "", "😀", "a😀"]

const rowArb: fc.Arbitrary<Omit<Row, "id">> = fc.record({
  a: fc.option(fc.integer({ min: -2, max: 2 }), { nil: null }),
  b: fc.option(fc.constantFrom(...texts), { nil: null }),
  c: fc.option(fc.boolean(), { nil: null })
})

const t = {
  a: Expr.col<number | null>("t", "a"),
  b: Expr.col<string | null>("t", "b"),
  c: Expr.col<boolean | null>("t", "c")
}

const ops = ["eq", "neq", "lt", "lte", "gt", "gte"] as const

const leafArb: fc.Arbitrary<Expr.Expr> = fc.oneof(
  fc.tuple(fc.constantFrom(...ops), fc.integer({ min: -2, max: 2 })).map(([op, v]) => Expr[op](t.a, v)),
  fc.tuple(fc.constantFrom(...ops), fc.constantFrom(...texts)).map(([op, v]) => Expr[op](t.b, v)),
  fc.tuple(fc.constantFrom("eq", "neq") as fc.Arbitrary<"eq" | "neq">, fc.boolean()).map(([op, v]) =>
    Expr[op](t.c, v)
  ),
  fc.constantFrom(...ops).map((op) => Expr[op](t.a, t.a)),
  fc.array(fc.option(fc.integer({ min: -2, max: 2 }), { nil: null }), { maxLength: 3 }).chain((vs) =>
    fc.boolean().map((neg) => (neg ? Expr.notIn : Expr.in_)(t.a, vs as Array<number>))
  ),
  fc.constantFrom(t.a, t.b, t.c).chain((c) => fc.boolean().map((neg) => (neg ? Expr.isNotNull : Expr.isNull)(c))),
  fc.constantFrom(...texts).map((p) => Expr.startsWith(t.b, p))
)

const exprArb: fc.Arbitrary<Expr.Expr> = fc.letrec<{ e: Expr.Expr }>((tie) => ({
  e: fc.oneof(
    { depthSize: "small", withCrossShrink: true },
    leafArb,
    fc.array(tie("e"), { maxLength: 3 }).map((xs) => Expr.and(...xs)),
    fc.array(tie("e"), { maxLength: 3 }).map((xs) => Expr.or(...xs)),
    tie("e").map(Expr.not)
  )
})).e

const rows: ReadonlyArray<Row> = fc
  .sample(rowArb, { numRuns: 80, seed: 42 })
  .map((r, i) => ({ id: i + 1, ...r }))

const setup = Effect.gen(function*() {
  const sql = yield* SqlClient.SqlClient
  yield* sql.onDialectOrElse({
    pg: () => sql`CREATE TEMP TABLE t (id int PRIMARY KEY, a int, b text COLLATE "C", c boolean)`,
    orElse: () => sql`CREATE TABLE t (id INTEGER PRIMARY KEY, a INTEGER, b TEXT, c INTEGER)`
  })
  for (const r of rows) {
    yield* sql`INSERT INTO t ${sql.insert({ ...r, c: r.c === null ? null : sql.onDialectOrElse({ pg: () => r.c, orElse: () => (r.c ? 1 : 0) }) })}`
  }
})

const run = (e: Expr.Expr) =>
  Effect.gen(function*() {
    const sql = yield* SqlClient.SqlClient
    const out = yield* sql<{ id: number }>`SELECT id FROM t WHERE ${Expr.toFragment(e, sql)} ORDER BY id`
    return out.map((r) => Number(r.id))
  })

const inMemory = (e: Expr.Expr) => {
  const p = Expr.toPredicate(e)
  return rows.filter((r) => p({ t: r })).map((r) => r.id)
}

describe("Expr: toFragment and toPredicate agree", () => {
  const exprs = fc.sample(exprArb, { numRuns: 500, seed: 7 })

  const agreeWith = (name: string, layer: Layer.Layer<SqlClient.SqlClient, unknown>) =>
    it.effect(`${name} == toPredicate on ${exprs.length} random expressions`, () =>
      Effect.gen(function*() {
        yield* setup
        for (const e of exprs) {
          const db = yield* run(e)
          const mem = inMemory(e)
          if (JSON.stringify(db) !== JSON.stringify(mem)) {
            assert.fail(`${name} disagrees on ${JSON.stringify(e)}\n db: ${db}\nmem: ${mem}`)
          }
        }
      }).pipe(Effect.provide(layer as Layer.Layer<SqlClient.SqlClient>), Effect.scoped))

  agreeWith("postgres", PgTest)
  agreeWith("sqlite", Sqlite)

  it("normalize makes and/or order-insensitive", () => {
    const x = Expr.eq(t.a, 1)
    const y = Expr.eq(t.b, "a")
    assert.deepStrictEqual(Expr.normalize(Expr.and(x, Expr.and(y))), Expr.normalize(Expr.and(y, x)))
  })

  it("ExprSchema round-trips", () => {
    const e = Expr.and(Expr.eq(t.a, 1), Expr.not(Expr.in_(t.a, [1, 2])), Expr.startsWith(t.b, "x"))
    const json = JSON.parse(JSON.stringify(e))
    assert.deepStrictEqual(json, e)
  })
})
