import type { PageSchema } from "../../platform/content/content.schema.ts"

const main = `import { BrowserHost } from "@effect/ui/html"

const Collections = Layer.mergeAll(
  IssueCollection.layer({ projectId: "demo-sync" }),
  MemberCollection.layer({ workspaceId: "demo" })
).pipe(
  Layer.provide(Clients),
  Layer.provide(CollectionStore.layerOpfs({ directory: "warp-issues" }))
)

const Commands = Layer.mergeAll(
  InsertIssueCommand.layer,
  UpdateIssueCommand.layer
).pipe(Layer.provideMerge(Collections))

BrowserHost.mount(IssueBoard, {}, document.getElementById("root")!).pipe(
  Layer.provide(Commands),
  Layer.launch,
  Effect.runFork
)`

const subscription = `import { Subscription } from "@effect/ui"

export const subscriptions = (def: typeof IssueBoardDef) =>
  def.subscriptions(() => [
    Subscription.make(
      "issue-items",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const members = yield* MemberCollection
          return IssueItemsCollectionQuery({ issues, members }).pipe(
            CollectionQuery.stream
          )
        })
      ).pipe(
        Stream.map(({ status, rows }) =>
          IssueBoardMessageSchema.Synced({ status, rows })
        )
      )
    )
  ])`

const command = `import { Command } from "@effect/ui"

export class UpdateIssueCommand extends Command.Service<
  UpdateIssueCommand
>()("issues/UpdateIssue", {
  args: { id: Schema.String, patch: IssuePatchSchema },
  success: IssueBoardMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      return ({ id, patch }) => issues.update(id, patch).pipe(settled)
    })
  )
}`

const update = `export const update = (def: typeof IssueBoardDef) =>
  def.update({
    Synced: ($, { status, rows }) => $.evolve({ status, rows }),
    Toggled: ($, { id, closed }) =>
      $.run(UpdateIssueCommand.make({ id, patch: { closed } })),
    Settled: ($) => $.model,
    Failed: ($, { reason }) => $.evolve({ error: reason })
  })`

const view = `Checkbox(h, {
  key: issue.id,
  checked: issue.closed,
  label: issue.title,
  onToggle: ({ checked }) => Msg.Toggled({ id: issue.id, closed: checked })
})`

export const effectUiPage: typeof PageSchema.Type = {
  title: "effect-ui",
  summary:
    "In an effect-ui app, collections are services in the app's context: queries come in as subscriptions, and writes go out as Commands.",
  sections: [
    {
      heading: "Mount with the collections",
      blocks: [
        {
          _tag: "Text",
          text: "Provide the collection layers to the app, and the Command layers that use them. The collections start syncing as the app starts, and stay open for its life."
        },
        { _tag: "Code", title: "main.ts", code: main, language: "ts" }
      ]
    },
    {
      heading: "Read: a subscription per query",
      blocks: [
        {
          _tag: "Text",
          text: "A component subscribes to a CollectionQuery's stream and turns each emission into a message. The update stores the rows in the model; the view renders them. The rows already include pending writes, so the view never deals with optimistic state."
        },
        {
          _tag: "Files",
          files: [
            { name: "issue-board.subscription.ts", code: subscription, language: "ts" },
            { name: "issue-board.update.ts", code: update, language: "ts" },
            { name: "issue-board.view.ts", code: view, language: "ts" }
          ]
        }
      ]
    },
    {
      heading: "Write: a Command per write",
      blocks: [
        {
          _tag: "Text",
          text: "Effects run only in Commands. A Command.Service yields the collection and calls insert, update or delete; its result comes back as a message, Settled or Failed, so the update can show an error when a write is rolled back."
        },
        { _tag: "Code", title: "issue-board.command.ts", code: command, language: "ts" }
      ]
    },
    {
      heading: "Styled with weft",
      blocks: [
        {
          _tag: "Text",
          text: "The example's board, and this site, use weft components copied into src/platform/ui by weft add: Checkbox, Input, Button and Layout for the board; CodeBlock, StepDiagram and Grid here. Nothing in Warp depends on weft; any effect-ui view can read a collection."
        }
      ]
    }
  ]
}
