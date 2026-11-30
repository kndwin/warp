# rule: http api files

A `*.http-api.ts` file, in an app's `shared` package, declares the app's **HttpApi**: its groups and endpoints, and
the API that adds them together (with `WarpGroup` from `@warp/schema/protocol`). The server implements it with
`HttpApiBuilder`; the client calls it through `HttpApiClient`.

```ts
export const TodosGroup = HttpApiGroup.make("todos").add(
  HttpApiEndpoint.post("create", "/todos", { payload: TodoRowSchema })
)
export const AppApi = HttpApi.make("app").add(TodosGroup).add(WarpGroup)
```

- Every export is a group named `…Group` or an API named `…Api`.
- Payloads, successes and errors are Schemas from the app's `*.schema.ts`.
- It is a data module, so `+rule/pure-files/pure-files.md` applies.

## ✅

```ts good path=packages/__rules__/src/note.http-api.ts
import { HttpApi, HttpApiGroup } from "effect/http-api"

export const NotesGroup = HttpApiGroup.make("notes")
export const NotesApi = HttpApi.make("notes").add(NotesGroup)
```

## ❌ a group without the suffix → function-names/prefix

```ts bad path=packages/__rules__/src/memo.http-api.ts
import { HttpApiGroup } from "effect/http-api"

export const memos = HttpApiGroup.make("memos")
```
