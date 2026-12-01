# rule: make files

A `*.make.ts` file is a module's **interface**: it exports a `make` constructor, plus the types
and companion constructors that go with it. Callers import it as a namespace:

```ts
import * as Table from "@warp/schema/table"
Shape.make("todos", { params: { orgId: Schema.String }, row: TodoRowSchema, key: "id" })
```

- It must export `const make`. It may also export `Service`, which builds a `Context.Service` class from the
  same inputs (`class TodoCollection extends DurableStreamCollection.Service<TodoCollection>()(…) {}`).
- It is a data module, so `+rule/pure-files/pure-files.md` applies: no effects at import or call time.
  `make` may return an Effect, a Stream or a Layer that runs later (`DurableStreamCollection.make`).
- File names are kebab-case and say what they make: `table/table.make.ts`, `collection-query/collection-query.dsl.ts`.

## ✅

```ts good
export interface Point {
  readonly x: number
  readonly y: number
}
export const make = (x: number, y: number): Point => ({ x, y })
```

## ❌ no make → make-files/exports-make

```ts bad
export const point = (x: number, y: number) => ({ x, y })
```
