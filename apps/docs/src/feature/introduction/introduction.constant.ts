import type { ContentSectionSchema } from "../../platform/content/content.schema.ts"

export const tagline = "An Effect-native sync engine."

export const pitch =
  "Describe the data a screen needs once, as a shape. Serve it from Postgres, MySQL or SQLite, over your own tables. Read it in the client from a local cache that stays live, and write to it before the server answers."

const shapeFile = `import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"

export const IssueRowSchema = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  closed: Schema.Boolean
})

export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String },
  row: IssueRowSchema,
  key: "id"
})`

const sourceFile = `import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"
import { IssueShape } from "./domain.shape.ts"

export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) =>
    CollectionExpression.eq(row.projectId, params.projectId)
})`

const collectionFile = `import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { IssueShape } from "./domain.shape.ts"

export class IssueCollection extends DurableStreamCollection.Service<
  IssueCollection
>()("app/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => \`issues:\${projectId}\` }
}) {}

// IssueCollection.layer({ projectId: "sync" })`

const queryFile = `import * as CollectionQuery from "@warp/client/collection-query"
import * as CollectionExpression from "@warp/schema/collection-expression"

export const OpenIssuesCollectionQuery = ({ issues, members }) =>
  CollectionQuery.from({ issue: issues }).pipe(
    CollectionQuery.leftJoin({ member: members }, ({ issue, member }) =>
      CollectionExpression.eq(issue.assigneeId, member.id)
    ),
    CollectionQuery.where(({ issue }) =>
      CollectionExpression.eq(issue.closed, false)
    ),
    CollectionQuery.select(({ issue, member }) => ({
      title: issue.title,
      assignee: member?.name ?? null
    }))
  )`

export const introductionSections: ReadonlyArray<typeof ContentSectionSchema.Type> = [
  {
    heading: "Three things you write",
    blocks: [
      {
        _tag: "Cards",
        cards: [
          {
            label: "Shape.make",
            title: "A shape",
            text: "The contract between client and server: a name, the params a client asks with, the row Schema it gets back and its key. It says nothing about storage."
          },
          {
            label: "SqlShape · QbShape · ReyloShape",
            title: "A shape source",
            text: "The server's implementation of a shape over your own tables. Write the filter as raw SQL, with effect-qb or as a reylo query; the client can't tell which."
          },
          {
            label: "DurableStreamCollection",
            title: "A collection",
            text: "The client's local copy of a shape's rows. It stays live, saves itself on the device, takes writes at once and joins with others in a CollectionQuery."
          }
        ]
      },
      {
        _tag: "Files",
        files: [
          { name: "domain.shape.ts", code: shapeFile, language: "ts" },
          { name: "issue.shape-source.ts", code: sourceFile, language: "ts" },
          { name: "issue.collection.ts", code: collectionFile, language: "ts" },
          { name: "issue.collection-query.ts", code: queryFile, language: "ts" }
        ]
      }
    ]
  },
  {
    heading: "How a change travels",
    blocks: [
      {
        _tag: "Text",
        text: "Any write syncs, whoever makes it: your HTTP handlers, Warp's /mutations endpoint, or someone at a SQL prompt. A trigger records every change to a tracked table, and Warp asks the database which open shapes each change belongs to."
      },
      {
        _tag: "Diagram",
        title: "One write, from click to every screen",
        idle: "Step through a write.",
        width: 100,
        height: 60,
        nodes: [
          { id: "ui", label: "Collection", caption: "Pending write", x: 14, y: 10 },
          { id: "api", label: "Your API", caption: "effect/sql handler", x: 50, y: 10 },
          { id: "db", label: "Database", caption: "Tables + triggers", x: 86, y: 10 },
          { id: "feed", label: "ChangeFeed", caption: "warp_changes", x: 86, y: 50 },
          { id: "shapes", label: "Shapes", caption: "matches()", x: 50, y: 50 },
          { id: "stream", label: "Shape stream", caption: "One per shape", x: 14, y: 50 }
        ],
        edges: [
          { from: "ui", to: "api" },
          { from: "api", to: "db" },
          { from: "db", to: "feed" },
          { from: "feed", to: "shapes" },
          { from: "shapes", to: "stream" },
          { from: "stream", to: "ui" }
        ],
        steps: [
          {
            caption:
              "The collection applies the write to a pending layer at once, so the screen changes before any request.",
            nodes: ["ui"],
            edges: []
          },
          {
            caption:
              "The write goes to your API or to /mutations. Handlers are plain effect/sql: no Warp calls inside.",
            nodes: ["ui", "api"],
            edges: ["ui->api"]
          },
          {
            caption: "The database commits it. A trigger, in the same transaction, records the old and new row.",
            nodes: ["api", "db", "feed"],
            edges: ["api->db", "db->feed"]
          },
          {
            caption:
              "Warp reads the change feed in commit order and asks the database whether each row is in each open shape, before and after.",
            nodes: ["feed", "shapes"],
            edges: ["feed->shapes"]
          },
          {
            caption: "Rows that moved in, changed or moved out are appended to each matching shape's stream.",
            nodes: ["shapes", "stream"],
            edges: ["shapes->stream"]
          },
          {
            caption:
              "Every client on that shape applies the change. Yours sees its own write come back and drops the pending layer.",
            nodes: ["stream", "ui"],
            edges: ["stream->ui"]
          }
        ]
      }
    ]
  },
  {
    heading: "Why it's built this way",
    blocks: [
      {
        _tag: "Table",
        columns: ["Choice", "What you get"],
        rows: [
          [
            "Shapes are contracts, not tables",
            "Clients never see your schema. The example serves one contract from three backends, and one test suite passes against all of them."
          ],
          [
            "The database decides what matches",
            "Filters run in your database, against the changed rows, so collation and NULL rules are exactly its own. Nothing is re-implemented in JavaScript on the server."
          ],
          [
            "Capture by trigger",
            "Handlers stay plain effect/sql, and writes made outside Warp still sync, because the trigger sees every committed change."
          ],
          [
            "Writes settle, they don't guess",
            "A handler says how to know its write is back (a txid, the key, the values) and the collection waits for exactly that, then drops its pending layer."
          ],
          [
            "Effect all the way down",
            "Shapes are Schemas, sources and collections are services and layers, and the client mounts in effect-ui or in React through Atoms."
          ]
        ]
      }
    ]
  },
  {
    heading: "Pick your stack",
    blocks: [
      {
        _tag: "Text",
        text: "Every layer is a choice, and the shape in the middle doesn't change. The example runs both clients against all three servers."
      },
      {
        _tag: "Table",
        columns: ["Layer", "Options"],
        rows: [
          ["Client view", "effect-ui (subscriptions and Commands), React (@effect/atom-react Atoms)"],
          [
            "Client cache",
            "DurableStreamCollection (live stream), QueryCollection (snapshot or your fetch), saved to OPFS"
          ],
          ["Server source", "effect/sql SqlShape, effect-qb QbShape, reylo ReyloShape; mix them per shape"],
          ["Database", "Postgres, MySQL or SQLite, picked by a ChangeFeed layer"]
        ]
      }
    ]
  },
  {
    heading: "Runs on",
    blocks: [
      {
        _tag: "Table",
        columns: ["Database", "Change feed", "Commit order", "Matching"],
        rows: [
          ["Postgres", "ChangeFeed.postgres", "Advisory lock until commit", "jsonb_populate_record CTE"],
          ["MySQL 8", "ChangeFeed.mysql", "Row lock on warp_tx until commit", "JSON_TABLE CTE"],
          ["SQLite", "ChangeFeed.sqlite", "One writer", "json_each CTE"]
        ]
      }
    ]
  }
]
