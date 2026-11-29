# rule: service files

A `*.service.ts` file holds **runtime code with effects**: a `Context.Service` and the layer that
builds it. It is where Warp talks to Postgres, durable streams and HTTP, owns fibers and holds
state.

```ts
export class Shapes extends Context.Service<Shapes, { readonly resolve: … }>()("@warp/server/Shapes") {
  static readonly layer = (config: …) => Layer.effect(Shapes, Effect.gen(function* () { … }))
}
```

- Every export is a `Context.Service` class, PascalCase, with an id of the form
  `@warp/<package>/<Name>`.
- The layer is a static member (`Shapes.layer`), not a separate export.
- Logic that can be pure (the move-in/move-out rule, compiling a filter) goes in a `*.pure.ts` and
  is called from here, so the service only wires effects together.
- A function that returns an Effect, Stream or Layer without being a service belongs in a
  `*.make.ts` (`+rule/make-files/make-files.md`).

## ✅

```ts good
import { Context, Effect, Layer } from "effect"

export class Clock extends Context.Service<Clock, { readonly now: Effect.Effect<number> }>()("@warp/rules/Clock") {
  static readonly layer = Layer.succeed(Clock, Clock.of({ now: Effect.succeed(0) }))
}
```

## ❌ a function next to the service → service-files/only-services

```ts bad
import { Context, Effect } from "effect"

export class Clock extends Context.Service<Clock, { readonly now: Effect.Effect<number> }>()("@warp/rules/Clock") {}
export const Now = Effect.succeed(0)
```
