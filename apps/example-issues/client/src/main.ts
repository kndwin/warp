import "./platform/ui/brand.theme.ts"
import { BrowserHost } from "@effect/ui/html"
import { CollectionStore } from "@warp/client/collection-store"
import { WarpClient } from "@warp/client/warp-client"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { InsertIssueCommand, UpdateIssueCommand } from "./feature/issue/issue-board.command.ts"
import { IssueBoard } from "./feature/issue/issue-board.component.ts"
import { IssueCollection } from "./feature/issue/issue.collection.ts"
import { MemberCollection } from "./feature/member/member.collection.ts"
import { ProjectCollection } from "./feature/project/project.collection.ts"
import { AppClient } from "./platform/api/app-client.service.ts"

const api = `${location.origin}/api`

const Clients = Layer.mergeAll(WarpClient.layer({ baseUrl: api }), AppClient.layer(api)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

const Store = CollectionStore.layerOpfs({ directory: "warp-example-issues" })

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
