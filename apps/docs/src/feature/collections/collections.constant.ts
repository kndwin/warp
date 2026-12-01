import type { PageSchema } from "../../platform/content/content.schema.ts"

const stream = `import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { SettleStrategy } from "@warp/client/settle-strategy"

export class IssueCollection extends DurableStreamCollection.Service<IssueCollection>()("issues/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => \`issues:\${projectId}\` },
  // insert and delete use Warp's /mutations; update goes through the app's own API
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.issues.update({ params: { id: key }, payload: patch })
      return SettleStrategy.Key()
    })
}) {}`

const query = `import * as QueryCollection from "@warp/client/query-collection"

// Warp's snapshot endpoint, refetched every 30 seconds
export class ProjectCollection extends QueryCollection.Service<ProjectCollection>()("issues/Project", {
  shape: ProjectShape,
  refetchInterval: "30 seconds",
  persist: { key: ({ workspaceId }) => \`projects:\${workspaceId}\` }
}) {}

// any fetch you like: here, the app's own HttpApi
export class MemberCollection extends QueryCollection.Service<MemberCollection>()("issues/Member", {
  shape: MemberShape,
  fetch: ({ workspaceId }) => Effect.flatMap(AppClient, (api) => api.members.list({ params: { workspaceId } })),
  onUpdate: ({ key, patch }) =>
    Effect.flatMap(AppClient, (api) => api.members.rename({ params: { id: key }, payload: { name: patch.name ?? "" } }))
}) {}`

const layers = `const Collections = Layer.mergeAll(
  IssueCollection.layer({ projectId: "demo-sync" }),
  ProjectCollection.layer({ workspaceId: "demo" }),
  MemberCollection.layer({ workspaceId: "demo" })
).pipe(
  Layer.provide(WarpClient.layer({ baseUrl: "/api" })),
  Layer.provide(AppClient.layer("/api")),
  Layer.provide(CollectionStore.layerOpfs({ directory: "warp-issues" })),
  Layer.provide(FetchHttpClient.layer)
)`

const use = `const issues = yield* IssueCollection

issues.get("demo-1")                 // Row | undefined, from the local cache
yield* SubscriptionRef.get(issues.rows)   // ReadonlyMap<string, Row>
issues.status                        // "loading" | "cached" | "ready" | "error"

yield* issues.insert({ id, projectId: "demo-sync", assigneeId: null, title: "Ship it", closed: false })
yield* issues.update("demo-1", { closed: true })
yield* issues.delete("demo-1")`

const collectionQuery = `export const IssueItemsCollectionQuery = ({ issues, members }) =>
  CollectionQuery.from({ issue: issues }).pipe(
    CollectionQuery.leftJoin({ member: members }, ({ issue, member }) =>
      CollectionExpression.eq(issue.assigneeId, member.id)
    ),
    CollectionQuery.orderBy(({ issue }) => [issue.closed, issue.title]),
    CollectionQuery.select(({ issue, member }) => ({
      id: issue.id,
      title: issue.title,
      closed: issue.closed,
      assignee: member?.name ?? null
    }))
  )

IssueItemsCollectionQuery({ issues, members }).pipe(CollectionQuery.stream)
// Stream<{ status, rows }>: emits whenever either collection changes`

const settle = `SettleStrategy.TransactionId({ txid }) // wait for this transaction's changes (what /mutations returns)
SettleStrategy.Key()                    // wait for any change to this row
SettleStrategy.Values()                 // wait until the row has the values written
SettleStrategy.Match({ match })         // wait for a change you recognise
SettleStrategy.Delay({ duration })      // wait a fixed time
SettleStrategy.None()                   // nothing to wait for`

export const collectionsPage: typeof PageSchema.Type = {
  title: "Collections",
  summary:
    "A collection is the client's local copy of one shape's rows: an Effect service the UI reads from, writes to, and joins with others.",
  sections: [
    {
      heading: "Two kinds",
      blocks: [
        {
          _tag: "Table",
          columns: ["Collection", "Reads from", "Stays fresh by", "Use it for"],
          rows: [
            [
              "DurableStreamCollection",
              "The shape's stream: a snapshot, then every change",
              "Following the stream, resuming from its last offset",
              "Data that changes while the screen is open"
            ],
            [
              "QueryCollection",
              "Warp's snapshot endpoint, or any fetch you give it",
              "Refetching on an interval, or when you call refetch",
              "Data you load on demand, or that comes from your own API"
            ]
          ]
        },
        {
          _tag: "Files",
          files: [
            { name: "issue.collection.ts", code: stream, language: "ts" },
            { name: "project + member", code: query, language: "ts" }
          ]
        }
      ]
    },
    {
      heading: "Collections are services",
      blocks: [
        {
          _tag: "Text",
          text: "Service<Self>()(id, definition) makes a Context.Service with a layer that takes the shape's params. Provide the layers once, at the edge of the app, with a WarpClient and, to save rows on the device, a CollectionStore. Anything that runs in that context can yield the collection."
        },
        { _tag: "Code", title: "collections.layer.ts", code: layers, language: "ts" },
        { _tag: "Code", title: "reading and writing", code: use, language: "ts" }
      ]
    },
    {
      heading: "Optimistic writes",
      blocks: [
        {
          _tag: "Text",
          text: "insert, update and delete apply to a pending layer at once, so the row changes before any request. A pending write is a function re-applied over the synced row, so when other changes arrive first it rebases on them instead of clobbering them. If the server rejects the write, or the write is interrupted, the pending layer is dropped and the row rolls back."
        },
        {
          _tag: "Text",
          text: "Without a handler, writes go to Warp's /mutations endpoint, which writes through the shape's source in one transaction and returns its txid. With onInsert, onUpdate or onDelete, a write goes wherever you send it, usually your own HttpApi, and the handler says how to know it has come back."
        },
        { _tag: "Code", title: "SettleStrategy", code: settle, language: "ts" },
        {
          _tag: "Text",
          text: "The collection waits for exactly that change on the stream, then drops the pending layer. If the server accepted the write but the change isn't seen in time (the row left the shape, or the client went offline), the write still succeeds and the synced row stands."
        }
      ]
    },
    {
      heading: "Offline",
      blocks: [
        {
          _tag: "Text",
          text: "With CollectionStore.layerOpfs, each collection with a persist key saves its rows, and a stream collection its offset, to the browser's private file system. On the next start it opens from them with status cached, before the network answers, and resumes the stream where it left off."
        }
      ]
    },
    {
      heading: "Joining collections",
      blocks: [
        {
          _tag: "Text",
          text: "CollectionQuery reads collections like tables: from, innerJoin, leftJoin, where, orderBy and select, written with pipe. A query is itself a source, so queries compose. CollectionQuery.stream turns one into a Stream that effect-ui subscribes to and React reads through an Atom."
        },
        { _tag: "Code", title: "issue.collection-query.ts", code: collectionQuery, language: "ts" }
      ]
    }
  ]
}
