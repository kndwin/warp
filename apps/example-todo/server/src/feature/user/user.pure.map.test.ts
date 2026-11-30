import { assert, describe, it } from "@effect/vitest"
import { mapUserRecordToUser } from "./user.pure.map.ts"

describe("mapUserRecordToUser", () => {
  it("keeps what the client sees and drops the password hash", () => {
    // Arrange
    const userRecord = { id: "u1", orgId: "o1", name: "Ada", passwordHash: "secret" }
    // Act
    const user = mapUserRecordToUser({ userRecord })
    // Assert
    assert.deepStrictEqual(user, { id: "u1", orgId: "o1", name: "Ada" })
  })
})
