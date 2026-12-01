import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { AtomFileKind } from "./atom.rule-file-kind.ts"

export const AtomFilesRule = Rule.make({
  id: "atom-files",
  description: RuleDescription.make({
    title: "Atom files",
    category: "Client · React",
    summary:
      "A `*.atom.ts`, in a React client, declares effect Atoms (`effect/reactivity`): the bridge between the app's Effect services (collections, the HttpApi client) and React, read with `@effect/atom-react`'s hooks.",
    points: [
      "Every export is an Atom named `…Atom`: a runtime (`Atom.runtime(layer)`), a value read from a `Stream` or an `Effect` (`runtime.atom(…)`), or a write (`runtime.fn(…)`). Checked by `function-names`.",
      "Reads come from a `CollectionQuery` streamed through `CollectionQuery.stream`; writes call `insert`, `update` or `delete` on a collection service, so React never sees a pending write, a txid or a settle strategy.",
      "Declaring an Atom runs nothing; mounting it in a component does."
    ],
    examples: [
      RuleExample.make({
        file: "apps/x/client/src/feature/count/count.atom.ts",
        code: `
          import { Atom } from "effect/reactivity"

          export const CountAtom = Atom.make(0)
        `
      })
    ]
  }),
  fileKinds: [AtomFileKind]
})
