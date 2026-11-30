import "./platform/ui/brand.theme.ts"
import { BrowserHost } from "@effect/ui/html"
import { CollectionStore } from "@warp/client/collection-store"
import { WarpClient } from "@warp/client/warp-client"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { InsertIssueCommand, UpdateIssueCommand } from "./feature/issue/issue-board.command.ts"
import { IssueBoard } from "./feature/issue/issue-board.component.ts"
import { IssueCollection } from "@warp/example-issues-collections/issue-collection"
import { MemberCollection } from "@warp/example-issues-collections/member-collection"
import { ProjectCollection } from "@warp/example-issues-collections/project-collection"
import { AppClient } from "@warp/example-issues-collections/app-client"

const api = `${location.origin}/api`

const Clients = Layer.mergeAll(WarpClient.layer({ baseUrl: api }), AppClient.layer(api)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

const Store = CollectionStore.layerOpfs({ directory: "warp-issues" })

const Collections = Layer.mergeAll(
  IssueCollection.layer({ projectId: "demo-sync" }),
  ProjectCollection.layer({ workspaceId: "demo" }),
  MemberCollection.layer({ workspaceId: "demo" })
).pipe(Layer.provide(Clients), Layer.provide(Store))

const Commands = Layer.mergeAll(InsertIssueCommand.layer, UpdateIssueCommand.layer).pipe(
  Layer.provideMerge(Collections)
)

BrowserHost.mount(IssueBoard, {}, document.getElementById("root")!).pipe(
  Layer.provide(Commands),
  Layer.launch,
  Effect.runFork
)
