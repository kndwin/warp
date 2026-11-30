import { SqliteClient } from "@effect/sql-sqlite-node"
import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { SqlClient } from "effect/sql"
import * as CollectionExpression from "./collection-expression.dsl.ts"
import { mapExpressionToFragment, mapExpressionToPredicate } from "./collection-expression.pure.map.ts"
import type { Expression as ExprNode } from "./collection-expression.schema.ts"

const t = {
  a: CollectionExpression.col<number | null>("t", "a"),
  b: CollectionExpression.col<string | null>("t", "b"),
  c: CollectionExpression.col<boolean | null>("t", "c")
}

const rows = [
  { id: 1, a: 1, b: "Ab", c: true },
  { id: 2, a: null, b: "ab", c: false },
  { id: 3, a: 3, b: null, c: null }
]

const matching = (expr: ExprNode) => {
  const keep = mapExpressionToPredicate({ expr })
  return rows.filter((row) => keep({ t: row })).map((row) => row.id)
}

describe("mapExpressionToPredicate", () => {
  it("drops rows where a comparison is unknown, even under not", () => {
    // Arrange
    const expr = CollectionExpression.not(CollectionExpression.eq(t.a, 1))
    // Act
    const ids = matching(expr)
    // Assert
    assert.deepStrictEqual(ids, [3])
  })

  it("never matches NOT IN when the list holds a null", () => {
    // Arrange
    const expr = CollectionExpression.isNotIn(t.a, [5, null])
    // Act
    const ids = matching(expr)
    // Assert
    assert.deepStrictEqual(ids, [])
  })

  it("matches startsWith case-sensitively", () => {
    // Arrange
    const expr = CollectionExpression.startsWith(t.b, "a")
    // Act
    const ids = matching(expr)
    // Assert
    assert.deepStrictEqual(ids, [2])
  })

  it("treats a missing join row as nulls", () => {
    // Arrange
    const keep = mapExpressionToPredicate({ expr: CollectionExpression.isNull(CollectionExpression.col("u", "name")) })
    // Act
    const kept = keep({ t: rows[0], u: undefined })
    // Assert
    assert.isTrue(kept)
  })
})

describe("mapExpressionToFragment on SQLite", () => {
  it.effect("binds booleans as 1 and 0", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const expr = CollectionExpression.eq(t.c, true)
      // Act
      const [, params] = sql`SELECT 1 WHERE ${mapExpressionToFragment({ expr, sql })}`.compile()
      // Assert
      assert.deepStrictEqual(params, [1])
    }).pipe(Effect.provide(SqliteClient.layer({ filename: ":memory:" })))
  )

  it.effect("compiles startsWith to a prefix comparison", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const expr = CollectionExpression.startsWith(t.b, "a")
      // Act
      const [text] = sql`SELECT 1 WHERE ${mapExpressionToFragment({ expr, sql })}`.compile()
      // Assert
      assert.include(text, "substr(")
    }).pipe(Effect.provide(SqliteClient.layer({ filename: ":memory:" })))
  )

  it.effect("compiles an empty IN list to false", () =>
    Effect.gen(function* () {
      // Arrange
      const sql = yield* SqlClient.SqlClient
      const expr = CollectionExpression.isIn(t.a, [])
      // Act
      const [text] = sql`SELECT 1 WHERE ${mapExpressionToFragment({ expr, sql })}`.compile()
      // Assert
      assert.include(text, "1=0")
    }).pipe(Effect.provide(SqliteClient.layer({ filename: ":memory:" })))
  )
})
