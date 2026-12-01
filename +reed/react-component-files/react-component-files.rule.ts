import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"
import { ReactComponentFileKind } from "./component.rule-file-kind.ts"

export const ReactComponentFilesRule = Rule.make({
  id: "react-component-files",
  description: RuleDescription.make({
    title: "React component files",
    category: "Client · React",
    summary:
      "A `*.component.tsx` holds React components. They read Atoms with `useAtomValue`, write with `useAtomSet` or `useAtom` (`@effect/atom-react`), and keep only local UI state (`useState` for a draft) themselves.",
    points: [
      "Every export is a PascalCase component (`function-names`). Helpers private to the file stay unexported.",
      "Data comes from `*.atom.ts` files (`atom-files`), never from `fetch` or a collection directly.",
      "The repo-wide rules still apply: no comments, no ternaries (branch with `Match` or an early `return`), braces on every `if`, and types from Schemas."
    ],
    examples: [
      RuleExample.make({
        file: "apps/x/client/src/feature/hello/hello.component.tsx",
        code: `export const Hello = ({ name }: { readonly name: string }) => <p>Hello, {name}</p>`
      })
    ]
  }),
  fileKinds: [ReactComponentFileKind]
})
