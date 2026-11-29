import "./platform/ui/brand.theme.ts"
import { BrowserHost } from "@effect/ui/html"
import { WarpClient } from "@warp/client/WarpClient"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { AddTodo, CompleteTodo } from "./feature/todo-list/todo-list.command.ts"
import { TodoList } from "./feature/todo-list/todo-list.component.ts"
import { AppClient } from "./platform/sync/app-client.service.ts"
import { TodoSync } from "./platform/sync/todo-sync.service.ts"

const api = `${location.origin}/api`

const Clients = Layer.mergeAll(WarpClient.layer({ baseUrl: api }), AppClient.layer(api)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

const Sync = TodoSync.layer({ orgId: "demo" }).pipe(Layer.provide(Clients))

const Commands = Layer.mergeAll(CompleteTodo.layer, AddTodo.layer).pipe(Layer.provideMerge(Sync))

BrowserHost.mount(TodoList, {}, document.getElementById("root")!).pipe(
  Layer.provide(Commands),
  Layer.launch,
  Effect.runFork
)
