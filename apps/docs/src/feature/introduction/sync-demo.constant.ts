import type { SyncStateSchema } from "./sync-demo.schema.ts"

export const syncDemoTitles = [
  "Queue writes while offline",
  "Fix the typo in the README",
  "Resume streams after a reconnect",
  "Add a MySQL example",
  "Show who is typing",
  "Document change feeds"
]

export const syncDemoState: typeof SyncStateSchema.Type = {
  rows: [
    { id: "1", projectId: "sync", title: "Retry failed writes", closed: false },
    { id: "2", projectId: "sync", title: "Persist collections to disk", closed: true },
    { id: "3", projectId: "docs", title: "Write the shapes guide", closed: false }
  ],
  clients: { a: { projectId: "sync", filter: "all" }, b: { projectId: "docs", filter: "all" } },
  log: [],
  seq: 4
}

export const syncDemoLogSize = 6

export const syncDemoTick = "2400 millis"

export const syncDemoFileNames = [
  "domain.shape.ts",
  "issue.shape-source.ts",
  "issue.collection-query.ts",
  "issue-board.subscription.ts",
  "open-issues.tsx"
]
