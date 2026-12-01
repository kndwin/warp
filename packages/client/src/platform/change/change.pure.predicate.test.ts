import { assert, describe, it } from "@effect/vitest"
import type { Change, Mutation } from "./change.constant.ts"
import { isChangeOf } from "./change.pure.predicate.ts"

type Row = { readonly id: string; readonly title: string; readonly done: boolean }

const row: Row = { id: "a", title: "Ship", done: false }

const inserted = (key: string): Change<Row> => ({ _tag: "Insert", key, value: row, txid: "1" })
const updated = (key: string, value: Row): Change<Row> => ({ _tag: "Update", key, value, txid: "1" })
const deleted = (key: string): Change<Row> => ({ _tag: "Delete", key, txid: "1" })

describe("isChangeOf", () => {
  it("matches an insert to the insert of the same key", () => {
    // Arrange
    const mutation: Mutation<Row, Row> = { _tag: "Insert", key: "a", row }
    // Act
    const results = [inserted("a"), inserted("b"), updated("a", row)].map((change) => isChangeOf({ mutation, change }))
    // Assert
    assert.deepStrictEqual(results, [true, false, false])
  })

  it("matches an update only once the patched values arrive", () => {
    // Arrange
    const mutation: Mutation<Row, Row> = { _tag: "Update", key: "a", patch: { done: true } }
    // Act
    const results = [updated("a", { ...row, done: true }), updated("a", row)].map((change) =>
      isChangeOf({ mutation, change })
    )
    // Assert
    assert.deepStrictEqual(results, [true, false])
  })

  it("matches a delete to the delete of the same key", () => {
    // Arrange
    const mutation: Mutation<Row, Row> = { _tag: "Delete", key: "a" }
    // Act
    const results = [deleted("a"), deleted("b")].map((change) => isChangeOf({ mutation, change }))
    // Assert
    assert.deepStrictEqual(results, [true, false])
  })

  it("matches any change to the key when settling by key", () => {
    // Arrange
    const mutation: Mutation<Row, Row> = { _tag: "Update", key: "a", patch: { title: "  Ship  " } }
    // Act
    const results = [updated("a", row), deleted("a"), updated("b", row)].map((change) =>
      isChangeOf({ mutation, change, by: "key" })
    )
    // Assert
    assert.deepStrictEqual(results, [true, true, false])
  })
})
