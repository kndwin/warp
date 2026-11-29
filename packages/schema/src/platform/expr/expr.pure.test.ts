import { assert, describe, it } from "@effect/vitest"
import * as Expr from "./expr.dsl.ts"
import { composeBound, composeNormalized, getColumns, getComparison } from "./expr.pure.ts"

const t = { a: Expr.col<number | null>("t", "a"), b: Expr.col<string | null>("t", "b") }

describe("getColumns", () => {
  it("lists every column an expression reads", () => {
    // Arrange
    const expr = Expr.and(Expr.eq(t.a, 1), Expr.or(Expr.isNull(t.b), Expr.eq(t.a, t.a)))
    // Act
    const columns = getColumns({ expr })
    // Assert
    assert.deepStrictEqual([...columns], ["t.a", "t.b"])
  })
})

describe("composeBound", () => {
  it("replaces params with their values", () => {
    // Arrange
    const expr = Expr.eq(t.b, Expr.param<string>("org"))
    // Act
    const bound = composeBound({ expr, params: { org: "acme" } })
    // Assert
    assert.deepStrictEqual(bound, Expr.eq(t.b, "acme"))
  })

  it("fails on a param with no value", () => {
    // Arrange
    const expr = Expr.eq(t.b, Expr.param<string>("org"))
    // Act
    const bind = () => composeBound({ expr, params: {} })
    // Assert
    assert.throws(bind)
  })
})

describe("composeNormalized", () => {
  it("gives and/or the same form whatever the argument order", () => {
    // Arrange
    const x = Expr.eq(t.a, 1)
    const y = Expr.eq(t.b, "a")
    // Act
    const [left, right] = [Expr.and(x, Expr.and(y)), Expr.and(y, x)].map((expr) => composeNormalized({ expr }))
    // Assert
    assert.deepStrictEqual(left, right)
  })

  it("unwraps an and of one argument", () => {
    // Arrange
    const x = Expr.eq(t.a, 1)
    // Act
    const normalized = composeNormalized({ expr: Expr.and(Expr.and(x)) })
    // Assert
    assert.deepStrictEqual(normalized, x)
  })
})

describe("getComparison", () => {
  it("orders text by code point, like COLLATE C", () => {
    // Arrange
    const [privateUse, emoji] = ["", "😀"]
    // Act
    const order = getComparison({ left: privateUse, right: emoji })
    // Assert
    assert.isBelow(order, 0)
  })

  it("puts nulls last", () => {
    // Arrange
    const values = [null, 2, 1]
    // Act
    const sorted = values.toSorted((left, right) => getComparison({ left, right }))
    // Assert
    assert.deepStrictEqual(sorted, [1, 2, null])
  })
})
