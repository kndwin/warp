import { CollectionStore } from "@warp/client/collection-store"
import { WarpClient } from "@warp/client/warp-client"
import { AppClient } from "@warp/example-issues-collections/app-client"
import { IssueCollection } from "@warp/example-issues-collections/issue-collection"
import { MemberCollection } from "@warp/example-issues-collections/member-collection"
import { ProjectCollection } from "@warp/example-issues-collections/project-collection"
import { Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { Atom } from "effect/reactivity"

const api = `${location.origin}/api`

const Clients = Layer.mergeAll(WarpClient.layer({ baseUrl: api }), AppClient.layer(api)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

const Collections = Layer.mergeAll(
  IssueCollection.layer({ projectId: "demo-sync" }),
  ProjectCollection.layer({ workspaceId: "demo" }),
  MemberCollection.layer({ workspaceId: "demo" })
).pipe(Layer.provide(Clients), Layer.provide(CollectionStore.layerOpfs({ directory: "warp-issues-react" })))

export const AppRuntimeAtom = Atom.runtime(Collections)
