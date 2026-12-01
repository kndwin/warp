# rule: component files

A `*.component.ts` file exports an **`Html.component`**: an app's own stateful UI, built from the
weft components that `weft add` copied into `src/platform/ui/`. A stateful component is split into
parts (`+rule/component-parts/component-parts.md`), and the `*.component.ts` only wires them:
`XDef.make({ init, update, view, subscriptions })`.

Styled primitives and view helpers are not app code: they come from weft, and `weft add` keeps
them in `src/platform/ui/`, which these rules exempt.

## ✅ an app component

```ts good
import { Html } from "@effect/ui/html"
export const Todos = Html.component({ name: "Todos" })
```

## ❌ a view function → component-files/app-component

```ts bad
export const Badge = (h: { span: unknown }) => h.span
```
