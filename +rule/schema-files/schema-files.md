# rule: schema files

A `*.schema.ts` file holds **Schemas**: the shapes of data, built with `Schema.*`, `Model.*`, or
`UiSchema.*` (from `@effect/ui`) for a component's messages.
Each export is a Schema, optionally with its type next to it:

```ts
export const ToneSchema = Schema.Literals(["primary", "neutral", "danger"])
export type Tone = typeof ToneSchema.Type
```

- Exports are Schemas, named `…Schema`, and their types, named without the suffix.
- Schema classes count as Schemas and are named for what they are: errors
  (`class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()(…)`) and models
  (`class Todo extends Model.Class<Todo>("Todo")(…)`).
- A recursive shape (`Expr`) is declared as a type next to its Schema.
- Exports are Schemas and types only. A function goes in a `*.pure.ts`; a plain value in a
  `*.constant.ts`.
- Imports come from `effect` (and `effect/*`, for `Model` or a type), `@effect/ui`, another `*.schema.ts`, or a
  package export of one, named `…Schema` (`@warp/schema/ExprSchema`). A schema never pulls in
  runtime code.
- Exported functions in a `*.pure.ts` take their input as one of these Schema types
  (`+rule/pure-files/pure-files.md`).
- It is a data module, so `+rule/pure-files/pure-files.md` applies. It has no logic of its own, so it needs no
  test; the code that decodes with it is tested.

## ✅

```ts good
import { Schema } from "effect"

export const SizeSchema = Schema.Literals(["sm", "md"]).pipe(Schema.annotate({ title: "Size" }))
export type Size = typeof SizeSchema.Type
export const PointSchema = Schema.Struct({ x: Schema.Number, y: Schema.Number })
```

## ✅ an error class

```ts good
import { Schema } from "effect"

export class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()("ShapeNotFound", {
  name: Schema.String
}) {}
```

## ❌ not a Schema → schema-files/only-schemas

```ts bad
import { Schema } from "effect"

export const SizeSchema = Schema.Literals(["sm", "md"])
export const sizes = ["sm", "md"] as const
```

## ❌ a function → schema-files/only-schemas

```ts bad
import { Schema } from "effect"

export const decodeSize = Schema.decodeUnknownSync(Schema.Literals(["sm", "md"]))
export const isSmall = (s: string) => s === "sm"
```

## ❌ imports runtime code → schema-files/imports

```ts bad
import { Schema } from "effect"
import { Shapes } from "./shapes.service.ts"

export const ConfigSchema = Schema.Struct({ url: Schema.String })
```
