import type { PageSchema } from "../../platform/content/content.schema.ts"

const schema = `import { Schema } from "effect"

export const IssueRowSchema = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  closed: Schema.Boolean
})`

const shape = `import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"
import { IssueRowSchema } from "./domain.schema.ts"

export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String }, // what a client subscribes with
  row: IssueRowSchema,                  // what each row decodes as
  key: "id"                             // which field identifies a row
})

type IssueRow = Shape.Row<typeof IssueShape>       // typeof IssueRowSchema.Type
type IssueParams = Shape.Params<typeof IssueShape> // { readonly projectId: string }`

const layout = `apps/example-issues/
  shared/          domain.schema.ts · domain.shape.ts · domain.http-api.ts
  server-*/        imports the shapes, gives each one a source
  collections/     imports the shapes, gives each one a collection`

const wire = `POST /warp/shapes/issues        { "projectId": "sync" }
→ { "streamUrl": "/streams/shapes/issues/…", "generation": 1 }

GET  /streams/shapes/issues/…?offset=-1
→ [{ "_tag": "insert", "key": "sync-1", "value": { "id": "sync-1", … }, "txid": null }, …,
   { "_tag": "control", "control": "snapshot-end" }]`

export const shapesPage: typeof PageSchema.Type = {
  title: "Shapes",
  summary:
    "A shape is the contract between client and server: which rows a screen may ask for, and what each row looks like. It says nothing about where the rows live.",
  sections: [
    {
      heading: "A contract, not a table",
      blocks: [
        {
          _tag: "Text",
          text: "Shape.make takes a name and three things: the params a client subscribes with, the row Schema every row decodes as, and the field that identifies a row. That's all both sides need to agree on. The server decides which table and which filter serve it; the client decides how to cache and show it."
        },
        {
          _tag: "Files",
          files: [
            { name: "domain.shape.ts", code: shape, language: "ts" },
            { name: "domain.schema.ts", code: schema, language: "ts" }
          ]
        },
        {
          _tag: "Text",
          text: "Because a shape is only Schemas, it goes in a package both sides import. In the example that's shared/, next to the app's own HttpApi."
        },
        { _tag: "Code", title: "who imports a shape", code: layout, language: "plain" }
      ]
    },
    {
      heading: "What the contract guarantees",
      blocks: [
        {
          _tag: "Table",
          columns: ["Part", "Guarantee"],
          rows: [
            ["params", "Decoded on the server before any query runs; a bad request is rejected, never guessed at."],
            [
              "row",
              "Every row is decoded and re-encoded with this Schema before it goes on the wire, so a column the contract leaves out (members.email in the example) is never sent."
            ],
            [
              "key",
              "Inserts, updates and deletes on the stream are addressed by it, and writes from the client use it too."
            ],
            ["name", "Addresses the shape in the protocol: /warp/shapes/:name, and { shape } on a mutation."]
          ]
        }
      ]
    },
    {
      heading: "One shape, many subscriptions",
      blocks: [
        {
          _tag: "Text",
          text: "Each distinct set of params is its own live shape on the server: issues for project sync and issues for project docs are two streams. Clients asking for the same params share one stream. A shape's stream starts with a snapshot, ends it with a snapshot-end control message, then carries inserts, updates and deletes as rows move in and out."
        },
        { _tag: "Code", title: "the protocol, roughly", code: wire, language: "plain" }
      ]
    },
    {
      heading: "Where a shape goes next",
      blocks: [
        {
          _tag: "Cards",
          cards: [
            {
              label: "server",
              title: "A source",
              text: "SqlShape, QbShape or ReyloShape implements the shape over your table. See the effect/sql, effect-qb and reylo pages."
            },
            {
              label: "server",
              title: "A change feed",
              text: "Captures every change to the source's table, so the shape's stream stays live. See Change feeds."
            },
            {
              label: "client",
              title: "A collection",
              text: "DurableStreamCollection or QueryCollection caches the shape's rows on the device. See Collections."
            }
          ]
        }
      ]
    }
  ]
}
