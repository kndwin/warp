# rule: component parts

A stateful `@effect/ui` component is split by concern, one file kind each. `x.component.ts` makes the definition
(`Html.component`) and wires the parts into it. Each part is a function of the definition, so the definition types it,
and imports it **as a type only**: the component imports the parts at runtime, so a value import back would be a
cycle that fails at load.

| file                | holds                                        | built with                                            | named                  |
| :------------------ | :------------------------------------------- | :---------------------------------------------------- | :--------------------- |
| `x.schema.ts`       | props, model, message and events Schemas     | `Schema.Struct`, `UiSchema.TaggedEnum`                | `…Schema`              |
| `x.component.ts`    | the definition and the wiring                | `Html.component({ … })`, then `XDef.make({ … })`      | `XDef` and PascalCase  |
| `x.update.ts`       | how the model changes, per message           | `(def: typeof XDef) => def.update({ … })`             | `update`, `handle…`    |
| `x.view.ts`         | the view and its fragments                   | `(def: typeof XDef) => def.view(f)`                   | `view`, `head`, Pascal |
| `x.command.ts`      | the only place effects run                   | `Command.make`, `Command.Service`                     | PascalCase             |
| `x.subscription.ts` | live queries, Router changes, timers, events | `(def: typeof XDef) => def.subscriptions(f)`          | `subscriptions`        |
| `x.route.ts`        | the feature's URLs                           | `Route.make(path, { params, search })`, `Route.union` | `…Route`               |

```ts
// x.component.ts
export const XDef = Html.component({ name: "X", model: XModelSchema, message: XMessageSchema })
export const X = XDef.make({ init, update: update(XDef), view: view(XDef), subscriptions: subscriptions(XDef) })
```

- Effects never run in `update` or `view`: they return Commands, which `$.run(...)` hands to the
  runtime. Commands are defined only in `*.command.ts`.
- `update`, `view` and `route` files are data modules (`+rule/pure-files/pure-files.md`).
- A page with no state of its own is just a view: `x.route.ts` plus `x.view.ts` exporting
  `XPage(h, …)`.

## ✅ a Command in its own file

```ts good path=packages/__rules__/src/feature/copy/copy.command.ts
import { Command } from "@effect/ui"
import { Effect } from "effect"

export const CopyText = Command.make("weft/Copy", { args: {} }, () => Effect.void)
```

## ✅ an update that runs a Command

```ts good path=packages/__rules__/src/feature/copy/copy.update.ts
import { CopyText } from "./copy.command.ts"
import type { CopyDef } from "./copy.component.ts"

export const update = (def: typeof CopyDef) => def.update({ Pressed: ($) => $.run(CopyText.make({})) })
```

## ❌ a Command defined in an update → component-parts/commands-in-command-files

```ts bad path=packages/__rules__/src/feature/copy/paste.update.ts
import { Command } from "@effect/ui"
import { Effect } from "effect"
import type { CopyDef } from "./copy.component.ts"

const Paste = Command.make("weft/Paste", { args: {} }, () => Effect.void)
export const update = (def: typeof CopyDef) => def.update({ Pressed: ($) => $.run(Paste.make({})) })
```

## ❌ a part importing the component as a value → component-parts/type-only-definition

```ts bad path=packages/__rules__/src/feature/copy/copy.view.ts
import { CopyDef } from "./copy.component.ts"

export const view = CopyDef.view(() => null)
```
