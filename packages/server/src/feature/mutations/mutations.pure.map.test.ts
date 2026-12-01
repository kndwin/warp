import { assert, describe, it } from "@effect/vitest"
import { MutationRejected } from "@warp/schema/protocol-schema"
import { mapErrorToRejection } from "./mutations.pure.map.ts"

describe("mapErrorToRejection", () => {
  it("keeps a rejection as it is", () => {
    // Arrange
    const error = new MutationRejected({ reason: "title is empty" })
    // Act
    const rejection = mapErrorToRejection({ error })
    // Assert
    assert.strictEqual(rejection, error)
  })

  it("rejects a missing row as not found", () => {
    // Arrange
    const error = { _tag: "NoSuchElementError" }
    // Act
    const rejection = mapErrorToRejection({ error })
    // Assert
    assert.strictEqual(rejection.reason, "row not found")
  })

  it("rejects any other error with its message", () => {
    // Arrange
    const error = new Error("connection lost")
    // Act
    const rejection = mapErrorToRejection({ error })
    // Assert
    assert.strictEqual(rejection.reason, "connection lost")
  })
})
