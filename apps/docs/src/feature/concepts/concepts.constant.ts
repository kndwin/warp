import type { PageSchema } from "../../platform/content/content.schema.ts"

const sources = `// raw SQL, with a typed filter or a Statement fragment
SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) => CollectionExpression.eq(row.projectId, params.projectId)
})
SqlShape.make(MemberShape, {
  table: "members",
  whereSql: (sql, params) => sql\`"workspaceId" = \${params.workspaceId}\`
})

// effect-qb: the row must fit the table, checked at compile time
QbShape.make(IssueShape, {
  table: IssueTable,
  where: (params) => Query.eq(IssueTable.projectId, params.projectId)
})

// reylo: a .sql file typed against your database
ReyloShape.make(IssueShape, { table: "issues", query: issuesByProject })`

const settle = `SettleStrategy.TransactionId({ txid }) // wait for this transaction's changes (what /mutations returns)
SettleStrategy.Key()                    // wait for any change to this row
SettleStrategy.Values()                 // wait until the row has the values written
SettleStrategy.Match({ match })         // wait for a change you recognise
SettleStrategy.Delay({ duration })      // wait a fixed time
SettleStrategy.None()                   // nothing to wait for`

const query = `IssueItemsCollectionQuery({ issues, members }).pipe(CollectionQuery.stream)
// Stream<ReadonlyArray<IssueItem>>: emits again whenever either collection changes`

export const conceptsPage: typeof PageSchema.Type = {
  title: "Concepts",
  summary: "The pieces Warp is made of, from the contract both sides share to the cache the screen reads.",
  sections: [
    {
      heading: "Shapes",
      blocks: [
        {
          _tag: "Text",
          text: "A shape is the protocol. Shape.make takes a name, the params a client subscribes with, the row Schema and the row's key. A client asks for issues with { projectId }, and gets rows that decode with IssueRowSchema, whatever table they came from. Columns the contract leaves out are never sent: rows are encoded with the shape's Schema before they go on the wire."
        }
      ]
    },
    {
      heading: "Shape sources",
      blocks: [
        {
          _tag: "Text",
          text: "A source implements a shape on the server. It answers three questions: which rows are in the shape now (snapshot), whether given rows are in it (matches), and how to write a row (writes). Three adapters ship; a server can mix them, one per shape."
        },
        { _tag: "Code", title: "the three adapters", code: sources, language: "ts" },
        {
          _tag: "Table",
          columns: ["Adapter", "Package", "Databases"],
          rows: [
            ["SqlShape", "@warp/server/sql-shape", "Postgres, MySQL, SQLite"],
            ["QbShape", "@warp/server-qb/qb-shape", "Postgres"],
            ["ReyloShape", "@warp/server-reylo/reylo-shape", "Postgres, MySQL"]
          ]
        }
      ]
    },
    {
      heading: "Change feeds",
      blocks: [
        {
          _tag: "Text",
          text: "A ChangeFeed is how Warp learns what changed. It installs a trigger on every table a source reads; each insert, update and delete writes its old and new row to warp_changes in the same transaction. The feed reads those changes in commit order, never splitting a transaction, takes snapshots at a known position, and stamps /mutations writes with a transaction id."
        },
        {
          _tag: "Table",
          columns: ["Layer", "Commit order", "Transaction id"],
          rows: [
            ["ChangeFeed.postgres", "An advisory lock held from the first change until commit", "pg_current_xact_id()"],
            ["ChangeFeed.mysql", "Triggers lock one warp_tx row until commit", "Stamped by Warp through warp_tx"],
            ["ChangeFeed.sqlite", "SQLite has one writer", "Stamped by Warp through warp_tx"]
          ]
        },
        {
          _tag: "Text",
          text: "For each batch of changes, Warp hands every open shape the changed rows, old and new, and its source asks the database whether they match, against a CTE that stands in for the table. Matched before and after is an update, only after is an insert, only before is a delete. A shape whose fan-out fails is retired with must-refetch, and its clients take a fresh snapshot."
        }
      ]
    },
    {
      heading: "Collections",
      blocks: [
        {
          _tag: "Table",
          columns: ["Collection", "Reads", "Use it for"],
          rows: [
            [
              "DurableStreamCollection",
              "A snapshot, then the shape's live stream",
              "Data that changes while the screen is open"
            ],
            [
              "QueryCollection",
              "Warp's snapshot endpoint, or any fetch you give it",
              "Data you refetch on demand, or that comes from your own API"
            ]
          ]
        },
        {
          _tag: "Text",
          text: "Both keep synced rows and pending writes apart. A write is a function re-applied over the synced row, so when other changes arrive first, it rebases instead of clobbering them. With a CollectionStore layer, a collection saves its rows to OPFS and opens from them offline."
        }
      ]
    },
    {
      heading: "Collection queries",
      blocks: [
        {
          _tag: "Text",
          text: "CollectionQuery joins, filters, orders and maps collections in the client, pipeably: from, innerJoin, leftJoin, where, orderBy, select. A query is itself a source, so queries compose, and CollectionQuery.stream turns one into a Stream the UI can subscribe to."
        },
        { _tag: "Code", code: query, language: "ts" }
      ]
    },
    {
      heading: "Settling writes",
      blocks: [
        {
          _tag: "Text",
          text: "A write handler returns how to know its write has come back. The collection waits for exactly that, then drops the pending layer. If the server rejects the write, the layer is dropped at once and the row rolls back. If the server accepted it but the change isn't seen in time, the write still succeeds and the synced row stands."
        },
        { _tag: "Code", title: "SettleStrategy", code: settle, language: "ts" }
      ]
    }
  ]
}
