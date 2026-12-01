import type { PageSchema } from "../../platform/content/content.schema.ts"

const example0 = `const issues = yield* IssueCollection
const open = [...(yield* SubscriptionRef.get(issues.rows)).values()].filter(
  (issue) => !issue.closed
)`

const example1 = `const issues = yield* IssueCollection
yield* issues.insert({
  id: crypto.randomUUID(),
  projectId,
  assigneeId: null,
  title,
  closed: false
})
yield* issues.update(id, { closed: true })
yield* issues.delete(id)`

const example2 = `export class IssueCollection extends DurableStreamCollection.Service<
  IssueCollection
>()("issues/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => \`issues:\${projectId}\` },
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      yield* api.issues.update({ params: { id: key }, payload: patch })
      return SettleStrategy.Key()
    })
}) {}`

const example3 = `const Collections = Layer.mergeAll(
  IssueCollection.layer({ projectId: "demo-sync" }),
  MemberCollection.layer({ workspaceId: "demo" })
).pipe(
  Layer.provide(WarpClient.layer({ baseUrl: "http://localhost:3000" })),
  Layer.provide(CollectionStore.layerOpfs({ directory: "warp-issues" })),
  Layer.provide(FetchHttpClient.layer)
)`

const example4 = `export class MemberCollection extends QueryCollection.Service<
  MemberCollection
>()("issues/Member", {
  shape: MemberShape,
  fetch: ({ workspaceId }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.members.list({ params: { workspaceId } })
    }),
  onUpdate: ({ key, patch }) =>
    Effect.gen(function* () {
      const api = yield* AppClient
      return yield* api.members.rename({
        params: { id: key },
        payload: { name: patch.name ?? "" }
      })
    })
}) {}

// or with no fetch: POST /warp/shapes/projects/rows every 30 seconds
export class ProjectCollection extends QueryCollection.Service<
  ProjectCollection
>()("issues/Project", {
  shape: ProjectShape,
  refetchInterval: "30 seconds"
}) {}`

const example5 = `onUpdate: ({ key, patch }) =>
  Effect.gen(function* () {
    const api = yield* AppClient
    const { txid } = yield* api.issues.update({
      params: { id: key },
      payload: patch
    })
    return SettleStrategy.TransactionId({ txid })
  })`

const example6 = `SettleStrategy.Match({
  match: (change, mutation) =>
    change._tag === "Update" &&
    change.key === mutation.key &&
    change.value.closed
})`

const example7 = `export const IssueItemsCollectionQuery = ({ issues, members }) =>
  CollectionQuery.from({ issue: issues }).pipe(
    CollectionQuery.leftJoin({ member: members }, ({ issue, member }) =>
      CollectionExpression.eq(issue.assigneeId, member.id)
    ),
    CollectionQuery.where(({ issue }) =>
      CollectionExpression.eq(issue.closed, false)
    ),
    CollectionQuery.orderBy(({ issue }) => [issue.title]),
    CollectionQuery.select(({ issue, member }) => ({
      id: issue.id,
      title: issue.title,
      assignee: member?.name ?? null
    }))
  )`

const example8 = `const issues = yield* IssueCollection
const members = yield* MemberCollection
IssueItemsCollectionQuery({ issues, members }).pipe(
  CollectionQuery.stream,
  Stream.runForEach(({ status, rows }) => Effect.log(status, rows.length))
)`

export const clientApiPage: typeof PageSchema.Type = {
  title: "@warp/client",
  summary:
    "Collections, live queries over them, and where they save. Every collection is an Effect service you provide as a layer with its params.",
  sections: [
    {
      heading: "Collection<Row, Create, Patch>",
      blocks: [
        {
          _tag: "Text",
          text: "What both kinds of collection give you, from @warp/client/collection."
        },
        {
          _tag: "Api",
          entries: [
            {
              name: "rows",
              example: example0,
              signature: "SubscriptionRef<ReadonlyMap<string, Row>>",
              text: "The synced rows with pending writes laid over them, by key."
            },
            {
              name: "status",
              signature: 'SubscriptionRef<"loading" | "cached" | "ready" | "error">',
              text: "Whether the rows are loading, loaded from the device, caught up with the server, or failed."
            },
            { name: "get", signature: "get(key: string): Row | undefined", text: "One row, as rows has it now." },
            {
              name: "insert · update · delete",
              example: example1,
              signature:
                "insert(value: Create): Effect<void, MutationFailed>\nupdate(key: string, patch: Patch): Effect<void, MutationFailed>\ndelete(key: string): Effect<void, MutationFailed>",
              text: "Applies the write at once as a pending write, runs the handler, and succeeds once it has settled. Fails with MutationFailed, and rolls back, when the handler fails."
            },
            {
              name: "MutationFailed",
              signature: "{ reason: string }",
              text: "From @warp/client/collection-schema."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/client/durable-stream-collection",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "DurableStreamCollection.Service",
              example: example2,
              signature: `class IssueCollection extends DurableStreamCollection.Service<IssueCollection>()("app/Issue", {
  shape: IssueShape,
  settleTimeout?: Duration.Input,          // default 15 seconds
  persist?: { key: (params) => string },   // save to a CollectionStore
  onInsert?: ({ row, params, mutation }) => Effect<SettleStrategy>,
  onUpdate?: ({ key, patch, params, mutation }) => Effect<SettleStrategy>,
  onDelete?: ({ key, params, mutation }) => Effect<SettleStrategy>
}) {}`,
              text: "Declares a collection backed by the shape's stream. Without a handler, a write goes to /mutations and settles by txid. A handler calls your own endpoint and returns how to settle. If nothing settles it within settleTimeout, a warning is logged and the pending write is dropped; the row shows the stream's version from then on."
            },
            {
              name: "IssueCollection.layer",
              example: example3,
              signature: "layer(params: Shape.Params<S>): Layer<IssueCollection, never, WarpClient | HttpClient | R>",
              text: "Opens the collection for these params, and syncs for the life of the layer. R is whatever the handlers need. If a CollectionStore is provided and persist is set, it saves there."
            },
            {
              name: "makeDefinition · make",
              text: "The same definition as a value, and the scoped constructor behind the service, for when you don't want a class."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/client/query-collection",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "QueryCollection.Service",
              example: example4,
              signature: `class MemberCollection extends QueryCollection.Service<MemberCollection>()("app/Member", {
  shape: MemberShape,
  fetch?: (params) => Effect<ReadonlyArray<Row>>,   // default: POST /warp/shapes/:name/rows
  refetchInterval?: Duration.Input,
  persist?: { key: (params) => string },
  onInsert?: ({ row, params }) => Effect<Row>,
  onUpdate?: ({ key, patch, params }) => Effect<Row>,
  onDelete?: ({ key, params }) => Effect<void>
}) {}`,
              text: "Declares a collection that fetches. A write settles on the handler's response: the row it returns becomes the synced row. A write with no handler fails. Fetches that started before a write settled are dropped, so they can't undo it."
            },
            {
              name: "refetch",
              signature: "Effect<void>",
              text: "Fetches again now."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/client/settle-strategy",
      blocks: [
        {
          _tag: "Text",
          text: "What a DurableStreamCollection handler returns, to say when its write shows up in the stream. Only changes that arrive after the write started count."
        },
        {
          _tag: "Api",
          entries: [
            {
              name: "SettleStrategy.TransactionId({ txid })",
              example: example5,
              text: "When a change with this txid arrives. The most precise: return the txid from ChangeFeed.write."
            },
            { name: "SettleStrategy.Key()", text: "When any change to the written key arrives." },
            {
              name: "SettleStrategy.Values()",
              text: "When a change to the written key arrives carrying the written values; for a delete, when the key's delete arrives."
            },
            {
              name: "SettleStrategy.Match({ match })",
              example: example6,
              signature: "match(change: Change<Row>, mutation: Mutation<Row, Create>): boolean",
              text: "When a change passes your test."
            },
            {
              name: "SettleStrategy.Delay({ duration })",
              text: "After a fixed time, whatever the stream says."
            },
            { name: "SettleStrategy.None()", text: "At once: the write is dropped as soon as the handler returns." }
          ]
        }
      ]
    },
    {
      heading: "@warp/client/collection-query",
      blocks: [
        {
          _tag: "Text",
          text: 'A pipeable, typed query over collections of either kind, joined in memory. Import it as a namespace: import * as CollectionQuery from "@warp/client/collection-query".'
        },
        {
          _tag: "Api",
          entries: [
            {
              name: "from",
              example: example7,
              signature: "from({ issue: issues }): Query",
              text: "Starts a query from one collection, or another query, under an alias."
            },
            {
              name: "innerJoin · leftJoin",
              signature: "innerJoin({ member: members }, ({ issue, member }) => Expression)",
              text: "Joins another source on a CollectionExpression. A left join's alias may be undefined."
            },
            {
              name: "where",
              signature: "where(({ issue }) => Expression)",
              text: "Filters with a CollectionExpression, evaluated with SQL's rules."
            },
            { name: "orderBy", signature: "orderBy(({ issue }) => [issue.title])", text: "Sorts by columns." },
            { name: "select", signature: "select((env) => Out)", text: "Maps each joined row to the output row." },
            {
              name: "stream",
              example: example8,
              signature: "stream(query): Stream<{ status; rows: ReadonlyArray<Out> }>",
              text: "Runs the query live. It emits again whenever a source's rows change, with the least ready status of its sources."
            }
          ]
        }
      ]
    },
    {
      heading: "Also exported",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "@warp/client/warp-client · WarpClient.layer",
              signature: "layer({ baseUrl: string })",
              text: "The protocol client. Needs an HttpClient, such as FetchHttpClient.layer."
            },
            {
              name: "@warp/client/collection-store · CollectionStore",
              signature: "layerOpfs({ directory: string }) · layerMemory",
              text: "Where collections with persist save their rows, stream URL and offset. layerOpfs writes one file per collection in the browser's origin private file system."
            },
            {
              name: "@warp/client/change · Change · Mutation",
              signature:
                "Change: Insert | Update | Delete with key, value, txid\nMutation: Insert | Update | Delete with key, row or patch",
              text: "A change from the stream, and the write a handler was called for."
            },
            {
              name: "@warp/client/durable-stream · DurableStream.make",
              signature: "make(url, { offset?, live? }): Stream<Batch, unknown, HttpClient>",
              text: "Reads a durable stream from an offset, long-polling when live. Collections use it; you rarely need to."
            }
          ]
        }
      ]
    }
  ]
}
