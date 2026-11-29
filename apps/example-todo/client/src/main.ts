import "./platform/ui/brand.theme.ts"
import { BrowserHost } from "@effect/ui/html"
import { CollectionStore } from "@warp/client/CollectionStore"
import { WarpClient } from "@warp/client/WarpClient"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { DeleteTodo, InsertTodo, UpdateTodo } from "./feature/todo-list/todo-list.command.ts"
import { TodoList } from "./feature/todo-list/todo-list.component.ts"
import { AppClient } from "./platform/sync/app-client.service.ts"
import { TodoSync } from "./platform/sync/todo-sync.service.ts"

const api = `${location.origin}/api`

const Clients = Layer.mergeAll(WarpClient.layer({ baseUrl: api }), AppClient.layer(api)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

const Store = CollectionStore.layerOpfs({ directory: "warp-example-todo" })

const Sync = TodoSync.layer({ orgId: "demo" }).pipe(Layer.provide(Clients), Layer.provide(Store))

const Commands = Layer.mergeAll(InsertTodo.layer, UpdateTodo.layer, DeleteTodo.layer).pipe(Layer.provideMerge(Sync))

BrowserHost.mount(TodoList, {}, document.getElementById("root")!).pipe(
  Layer.provide(Commands),
  Layer.launch,
  Effect.runFork
)
