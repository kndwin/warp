import { assert, describe, it } from "@effect/vitest"
import {
  getChangedState,
  getOpenRows,
  getOtherProject,
  getScriptedChange,
  getShapeRows,
  getVerdict
} from "./sync-demo.pure.ts"

const syncDemoState = {
  rows: [
    { id: "1", projectId: "sync" as const, title: "Retry failed writes", closed: false },
    { id: "2", projectId: "sync" as const, title: "Persist collections to disk", closed: true },
    { id: "3", projectId: "docs" as const, title: "Write the shapes guide", closed: false }
  ],
  projectId: "sync" as const,
  log: [],
  seq: 4
}

const issue = { id: "1", projectId: "sync" as const, title: "One", closed: false }

describe("getVerdict", () => {
  it("names what a change means to a shape by whether the row was in it and is in it now", () => {
    // Arrange
    const moved = { ...issue, projectId: "docs" as const }
    const changes = [
      { before: null, after: issue },
      { before: issue, after: { ...issue, closed: true } },
      { before: issue, after: moved },
      { before: moved, after: null }
    ]
    // Act
    const verdicts = changes.map((change) => getVerdict({ projectId: "sync", ...change }))
    // Assert
    assert.deepStrictEqual(verdicts, ["insert", "update", "delete", "skip"])
  })
})

describe("getShapeRows", () => {
  it("keeps the rows whose project is the shape's", () => {
    // Arrange
    const rows = syncDemoState.rows
    // Act
    const shaped = getShapeRows({ rows, projectId: "sync" })
    // Assert
    assert.deepStrictEqual(
      shaped.map((row) => row.id),
      ["1", "2"]
    )
  })
})

describe("getOpenRows", () => {
  it("drops closed rows", () => {
    // Arrange
    const rows = syncDemoState.rows
    // Act
    const open = getOpenRows({ rows })
    // Assert
    assert.deepStrictEqual(
      open.map((row) => row.id),
      ["1", "3"]
    )
  })
})

describe("getOtherProject", () => {
  it("swaps sync and docs", () => {
    // Arrange
    const projects = ["sync", "docs"] as const
    // Act
    const others = projects.map((projectId) => getOtherProject({ projectId }))
    // Assert
    assert.deepStrictEqual(others, ["docs", "sync"])
  })
})

describe("getChangedState", () => {
  it("adds a row and logs it as an insert into the shape", () => {
    // Arrange
    const change = { action: "add" as const, id: "", projectId: "sync" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.deepStrictEqual(state.rows.at(-1)?.id, "4")
    assert.deepStrictEqual(state.log, [{ seq: 4, issueId: "4", action: "add", verdict: "insert" }])
    assert.strictEqual(state.seq, 5)
  })

  it("moves a row out of the shape and logs it as a delete", () => {
    // Arrange
    const change = { action: "move" as const, id: "1", projectId: "sync" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.strictEqual(state.rows[0]?.projectId, "docs")
    assert.strictEqual(state.log[0]?.verdict, "delete")
  })

  it("closes a row in another project and logs it as skipped", () => {
    // Arrange
    const change = { action: "close" as const, id: "3", projectId: "docs" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.strictEqual(state.rows[2]?.closed, true)
    assert.strictEqual(state.log[0]?.verdict, "skip")
  })

  it("removes a row", () => {
    // Arrange
    const change = { action: "remove" as const, id: "2", projectId: "sync" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.deepStrictEqual(
      state.rows.map((row) => row.id),
      ["1", "3"]
    )
    assert.strictEqual(state.log[0]?.verdict, "delete")
  })
})

describe("getScriptedChange", () => {
  it("plays a cycle of adds, closes, moves and removes", () => {
    // Arrange
    const steps = [0, 1, 2, 3, 4, 5]
    // Act
    const changes = steps.map((step) => getScriptedChange({ state: syncDemoState, step }))
    // Assert
    assert.deepStrictEqual(changes, [
      { action: "add", id: "", projectId: "sync" },
      { action: "close", id: "1", projectId: "sync" },
      { action: "add", id: "", projectId: "docs" },
      { action: "move", id: "3", projectId: "docs" },
      { action: "move", id: "1", projectId: "sync" },
      { action: "remove", id: "1", projectId: "sync" }
    ])
  })
})
