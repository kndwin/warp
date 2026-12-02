import { assert, describe, it } from "@effect/vitest"
import {
  getChangedState,
  getFilteredRows,
  getOtherProject,
  getScriptedChange,
  getShapeRows,
  getSyncDemoFiles,
  getVerdict
} from "./sync-demo.pure.ts"

const syncDemoState = {
  rows: [
    { id: "1", projectId: "web" as const, title: "Retry failed writes", closed: false },
    { id: "2", projectId: "web" as const, title: "Persist collections to disk", closed: true },
    { id: "3", projectId: "mobile" as const, title: "Write the shapes guide", closed: false }
  ],
  clients: {
    a: { projectId: "web" as const, filter: "all" as const },
    b: { projectId: "mobile" as const, filter: "all" as const }
  },
  log: [],
  seq: 4
}

const issue = { id: "1", projectId: "web" as const, title: "One", closed: false }

describe("getVerdict", () => {
  it("names what a change means to a shape by whether the row was in it and is in it now", () => {
    // Arrange
    const moved = { ...issue, projectId: "mobile" as const }
    const changes = [
      { before: null, after: issue },
      { before: issue, after: { ...issue, closed: true } },
      { before: issue, after: moved },
      { before: moved, after: null }
    ]
    // Act
    const verdicts = changes.map((change) => getVerdict({ projectId: "web", ...change }))
    // Assert
    assert.deepStrictEqual(verdicts, ["insert", "update", "delete", "skip"])
  })
})

describe("getShapeRows", () => {
  it("keeps the rows whose project is the shape's", () => {
    // Arrange
    const rows = syncDemoState.rows
    // Act
    const shaped = getShapeRows({ rows, projectId: "web" })
    // Assert
    assert.deepStrictEqual(
      shaped.map((row) => row.id),
      ["1", "2"]
    )
  })
})

describe("getFilteredRows", () => {
  it("keeps every row, the open ones or the closed ones", () => {
    // Arrange
    const rows = syncDemoState.rows
    // Act
    const filtered = (["all", "open", "closed"] as const).map((filter) =>
      getFilteredRows({ rows, filter }).map((row) => row.id)
    )
    // Assert
    assert.deepStrictEqual(filtered, [["1", "2", "3"], ["1", "3"], ["2"]])
  })
})

describe("getOtherProject", () => {
  it("swaps web and mobile", () => {
    // Arrange
    const projects = ["web", "mobile"] as const
    // Act
    const others = projects.map((projectId) => getOtherProject({ projectId }))
    // Assert
    assert.deepStrictEqual(others, ["mobile", "web"])
  })
})

describe("getChangedState", () => {
  it("adds a row and logs it as an insert into the shape", () => {
    // Arrange
    const change = { action: "add" as const, id: "", projectId: "web" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.deepStrictEqual(state.rows.at(-1)?.id, "4")
    assert.deepStrictEqual(state.log, [{ seq: 4, issueId: "4", action: "add", a: "insert", b: "skip" }])
    assert.strictEqual(state.seq, 5)
  })

  it("moves a row from one client's shape to the other's", () => {
    // Arrange
    const change = { action: "move" as const, id: "1", projectId: "web" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.strictEqual(state.rows[0]?.projectId, "mobile")
    assert.strictEqual(state.log[0]?.a, "delete")
    assert.strictEqual(state.log[0]?.b, "insert")
  })

  it("closes a row, an update for the shape that has it and skipped for the other", () => {
    // Arrange
    const change = { action: "close" as const, id: "3", projectId: "mobile" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.strictEqual(state.rows[2]?.closed, true)
    assert.strictEqual(state.log[0]?.a, "skip")
    assert.strictEqual(state.log[0]?.b, "update")
  })

  it("removes a row", () => {
    // Arrange
    const change = { action: "remove" as const, id: "2", projectId: "web" as const }
    // Act
    const state = getChangedState({ state: syncDemoState, change })
    // Assert
    assert.deepStrictEqual(
      state.rows.map((row) => row.id),
      ["1", "3"]
    )
    assert.strictEqual(state.log[0]?.a, "delete")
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
      { action: "add", id: "", projectId: "web" },
      { action: "close", id: "1", projectId: "web" },
      { action: "add", id: "", projectId: "mobile" },
      { action: "move", id: "3", projectId: "mobile" },
      { action: "move", id: "1", projectId: "web" },
      { action: "remove", id: "1", projectId: "web" }
    ])
  })
})

describe("getSyncDemoFiles", () => {
  it("shows the files for the picked client, query layer and database", () => {
    // Arrange
    const stack = { client: "react" as const, query: "reylo" as const, database: "mysql" as const }
    // Act
    const files = getSyncDemoFiles({ stack })
    // Assert
    assert.deepStrictEqual(
      files.map((file) => file.name),
      [
        "issue.shape.ts",
        "issues-by-project.sql",
        "issue.shape-source.ts",
        "database.ts",
        "issue.collection.ts",
        "issue.collection-query.ts",
        "issues.tsx"
      ]
    )
    assert.include(files[2]?.code ?? "", "ReyloShape.make")
    assert.include(files[3]?.code ?? "", "MysqlClient")
  })
})
