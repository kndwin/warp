# rule: atom files

A `*.atom.ts` file, in a React client, declares **effect Atoms** (`effect/reactivity`): the bridge between the
app's Effect services (collections, the HttpApi client) and React, read with `@effect/atom-react`'s hooks.

```ts
export const AppRuntimeAtom = Atom.runtime(Collections)

export const IssueItemsAtom = AppRuntimeAtom.atom(
  Stream.unwrap(Effect.map(IssueCollection.asEffect(), (issues) => IssueItemsCollectionQuery({ issues, members })))
)

export const InsertIssueAtom = AppRuntimeAtom.fn((title: string) => Effect.flatMap(IssueCollection, (issues) => …))
```

- Every export is an Atom named `…Atom`: a runtime (`Atom.runtime(layer)`), a value read from a `Stream` or an
  `Effect` (`runtime.atom(…)`), or a write (`runtime.fn(…)`).
- Reads come from a `CollectionQuery` streamed through `CollectionQuery.stream`; writes call `insert`, `update` or
  `delete` on a collection service, so React never sees a pending write, a txid or a settle strategy.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring an Atom runs nothing; mounting it in a
  component does.

## ✅

```ts good path=packages/__rules__/src/count.atom.ts
import { Atom } from "effect/reactivity"

export const CountAtom = Atom.make(0)
```

## ❌ an Atom without the suffix → function-names/prefix

```ts bad path=packages/__rules__/src/total.atom.ts
import { Atom } from "effect/reactivity"

export const total = Atom.make(0)
```
