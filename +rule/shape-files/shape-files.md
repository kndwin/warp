# rule: shape files

A `*.shape.ts` file, in an app's `shared` package, declares **shape contracts**: what a client can subscribe to,
with no word about storage. Both sides import it: collections on the client, shape sources on the server
(`+rule/shape-source-files/shape-source-files.md`).

```ts
export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String },
  row: IssueRowSchema,
  key: "id"
})
```

- Every export is a contract named `…Shape`, made with `Shape.make(name, { params, row, key })`.
- `row` is a Schema from the app's `*.schema.ts`; `key` is one of its fields.
- It is a data module, so `+rule/pure-files/pure-files.md` applies.

## ✅

```ts good path=packages/__rules__/src/note.shape.ts
import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"

export const NoteShape = Shape.make("notes", {
  params: {},
  row: Schema.Struct({ id: Schema.String }),
  key: "id"
})
```

## ❌ a contract without the suffix → function-names/prefix

```ts bad path=packages/__rules__/src/memo.shape.ts
import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"

export const memos = Shape.make("memos", { params: {}, row: Schema.Struct({ id: Schema.String }), key: "id" })
```
