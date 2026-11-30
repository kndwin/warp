import { assert, describe, it } from "@effect/vitest"
import * as CollectionExpression from "./collection-expression.dsl.ts"
import { composeBound, composeNormalized, getColumns, getComparison } from "./collection-expression.pure.ts"

const t = { a: CollectionExpression.col<number | null>("t", "a"), b: CollectionExpression.col<string | null>("t", "b") }

describe("getColumns", () => {
  it("lists every column an expression reads", () => {
    // Arrange
    const expr = CollectionExpression.and(
      CollectionExpression.eq(t.a, 1),
      CollectionExpression.or(CollectionExpression.isNull(t.b), CollectionExpression.eq(t.a, t.a))
    )
    // Act
    const columns = getColumns({ expr })
    // Assert
    assert.deepStrictEqual([...columns], ["t.a", "t.b"])
  })
})

describe("composeBound", () => {
  it("replaces params with their values", () => {
    // Arrange
    const expr = CollectionExpression.eq(t.b, CollectionExpression.param<string>("org"))
    // Act
    const bound = composeBound({ expr, params: { org: "acme" } })
    // Assert
    assert.deepStrictEqual(bound, CollectionExpression.eq(t.b, "acme"))
  })

  it("fails on a param with no value", () => {
    // Arrange
    const expr = CollectionExpression.eq(t.b, CollectionExpression.param<string>("org"))
    // Act
    const bind = () => composeBound({ expr, params: {} })
    // Assert
    assert.throws(bind)
  })
})

describe("composeNormalized", () => {
  it("gives and/or the same form whatever the argument order", () => {
    // Arrange
    const x = CollectionExpression.eq(t.a, 1)
    const y = CollectionExpression.eq(t.b, "a")
    // Act
    const [left, right] = [
      CollectionExpression.and(x, CollectionExpression.and(y)),
      CollectionExpression.and(y, x)
    ].map((expr) => composeNormalized({ expr }))
    // Assert
    assert.deepStrictEqual(left, right)
  })

  it("unwraps an and of one argument", () => {
    // Arrange
    const x = CollectionExpression.eq(t.a, 1)
    // Act
    const normalized = composeNormalized({ expr: CollectionExpression.and(CollectionExpression.and(x)) })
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
