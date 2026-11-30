import "./platform/ui/brand.theme.ts"
import { BrowserHost } from "@effect/ui/html"
import { CollectionStore } from "@warp/client/collection-store"
import { WarpClient } from "@warp/client/warp-client"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { DeleteTodoCommand, InsertTodoCommand, UpdateTodoCommand } from "./feature/todo/todo-list.command.ts"
import { TodoList } from "./feature/todo/todo-list.component.ts"
import { AppClient } from "./platform/api/app-client.service.ts"
import { TodosCollection } from "./feature/todo/todo.collection.ts"
import { UsersCollection } from "./feature/user/user.collection.ts"

const api = `${location.origin}/api`

const Clients = Layer.mergeAll(WarpClient.layer({ baseUrl: api }), AppClient.layer(api)).pipe(
  Layer.provideMerge(FetchHttpClient.layer)
)

const Store = CollectionStore.layerOpfs({ directory: "warp-example-todo" })

const Collections = Layer.mergeAll(
  TodosCollection.layer({ orgId: "demo" }),
  UsersCollection.layer({ orgId: "demo" })
).pipe(Layer.provide(Clients), Layer.provide(Store))

const Commands = Layer.mergeAll(InsertTodoCommand.layer, UpdateTodoCommand.layer, DeleteTodoCommand.layer).pipe(
  Layer.provideMerge(Collections)
)

BrowserHost.mount(TodoList, {}, document.getElementById("root")!).pipe(
  Layer.provide(Commands),
  Layer.launch,
  Effect.runFork
)
