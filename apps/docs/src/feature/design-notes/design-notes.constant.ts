import type { PageSchema } from "../../platform/content/content.schema.ts"

export const designNotesPage: typeof PageSchema.Type = {
  title: "Design notes",
  summary:
    "What this proof of concept shows and how, the details the code relies on, the drift the tests guard against, and what isn't built yet.",
  sections: [
    {
      heading: "What it proves",
      blocks: [
        {
          _tag: "Table",
          columns: ["Idea", "Where", "Proven by"],
          rows: [
            [
              "A shape is a storage-free contract; one contract serves both collection kinds",
              "shape.make.ts, the example's *.collection.ts",
              "The e2e suite"
            ],
            [
              "Server sources sit behind one seam, and adapters mix in one app",
              "shape-source.make.ts, sql-shape, qb-shape, reylo-shape",
              "server-qb serves issues with QbShape and members with SqlShape"
            ],
            [
              "Fan-out asks the source, so filters keep the database's own semantics",
              "matches in each adapter, shapes.service.ts",
              "e2e: a move out of a shape, and a plain-SQL change streamed"
            ],
            [
              "One CollectionExpression AST compiles to SQL and to an in-memory predicate",
              "collection-expression.*",
              "collection-expression-agreement.test.ts: Postgres, SQLite and the predicate agree"
            ],
            [
              "A trigger change feed on Postgres, MySQL or SQLite, so handlers stay plain effect/sql",
              "change-feed.service.ts",
              "e2e on all three databases: handlers, /mutations and plain SQL all sync"
            ],
            [
              "Shape logs on durable streams, a snapshot at a known position, move-in and move-out",
              "shapes.service.ts, getMove",
              "e2e"
            ],
            [
              "Optimistic writes with settle strategies, response settling and rollback",
              "durable-stream-collection.make.ts, query-collection.make.ts",
              "e2e"
            ],
            ["A client-side join across both collection types", "collection-query.dsl.ts", "e2e"]
          ]
        }
      ]
    },
    {
      heading: "How it works",
      blocks: [
        {
          _tag: "Text",
          text: "Fan-out. Creating a shape and fanning out share a semaphore, so a new shape's position can't be skipped by a batch in flight. Each batch costs one matches query per open shape on the changed table."
        },
        {
          _tag: "Text",
          text: "Settling. A change can arrive before the request that caused it returns, so a collection remembers the txids and recent changes it has seen, and matching strategies only look at changes after the write started. Waits resolve only after the change is applied to the synced rows, so nothing flickers. A query collection settles on the handler's response, and drops any fetch that started before a write settled."
        },
        {
          _tag: "Text",
          text: "Resume. A stream collection resumes from the last offset it applied, not from the start."
        },
        {
          _tag: "Text",
          text: "Persistence. With a CollectionStore, a collection saves its synced rows (encoded with the shape's row Schema), the stream URL and the offset after each batch or refetch. layerOpfs writes one JSON file per collection with createWritable, which swaps the file in on close, so rows and offset never disagree; a Web Lock per file orders writes from several tabs. On start it loads the snapshot before touching the network and reports cached. If the stream URL still matches it resumes from the saved offset; if not, it reads the new stream from the start and replaces what it had. Stream paths are random per server run, so a server whose streams didn't survive a restart hands out new URLs instead of offsets that no longer mean anything."
        }
      ]
    },
    {
      heading: "Drift the property test catches",
      blocks: [
        {
          _tag: "Text",
          text: "The server never evaluates filters in JavaScript, but CollectionExpression still compiles two ways: to SQL for SqlShape and to a predicate for client queries. A property test runs both against Postgres and SQLite. Each of these was checked by breaking it on purpose and watching the test fail."
        },
        {
          _tag: "Table",
          columns: ["Drift", "Fix"],
          rows: [
            [
              'Text ordering: JS < compares UTF-16 code units, but Postgres COLLATE "C" and SQLite BINARY compare bytes.',
              "getComparison compares by code point."
            ],
            [
              "NOT IN with a null in the list is never true in SQL, and naive JS gets it wrong.",
              "The predicate follows SQL."
            ],
            [
              "SQLite LIKE is case-insensitive.",
              "startsWith compiles to substr(…) = ? on SQLite and LIKE 'x%' on Postgres."
            ],
            ["SQLite can't bind JS booleans.", "The compiler emits 1 and 0 for SQLite."]
          ]
        }
      ]
    },
    {
      heading: "Decisions worth keeping",
      blocks: [
        {
          _tag: "Table",
          columns: ["Decision", "Why"],
          rows: [
            [
              "Row fields are JSON primitives: string, number, boolean, null",
              "Timestamps would need their own client-side predicate semantics."
            ],
            [
              'Column names match the contract\'s field names ("projectId")',
              "A table row is already in row shape, for snapshots and changes alike, and can be rebuilt from JSON for matching."
            ],
            [
              "Primary keys are plain fields, generated on the client",
              "An optimistic insert has its key before the server sees it."
            ],
            [
              "Filters run in the database, not in JavaScript on the server",
              "Collation and NULL rules are the database's own, and a source can use any SQL its database has."
            ]
          ]
        }
      ]
    },
    {
      heading: "Not built yet",
      blocks: [
        {
          _tag: "Table",
          columns: ["Gap", "Today"],
          rows: [
            [
              "Offline writes",
              "Writes made offline fail and roll back; there is no persisted queue of pending writes."
            ],
            [
              "Tabs",
              "Each tab syncs on its own: no leader election, and the OPFS store runs on the main thread rather than in a worker with sync access handles."
            ],
            [
              "Auth and policies",
              "Sources see only the client's params; there is no request context to scope a shape or a /mutations write by user."
            ],
            ["Shape lifecycle", "Shapes are never collected, and streams aren't compacted."],
            [
              "Write throughput",
              "Postgres and MySQL serialize tracked writes with one lock; a WAL or binlog feed would replace it."
            ],
            ["Batching", "Mutations go one per request, and collection queries recompute in full on every change."]
          ]
        }
      ]
    }
  ]
}
