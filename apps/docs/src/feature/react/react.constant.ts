import type { PageSchema } from "../../platform/content/content.schema.ts"

const runtime = `import { Atom } from "effect/reactivity"

const Collections = Layer.mergeAll(
  IssueCollection.layer({ projectId: "demo-sync" }),
  MemberCollection.layer({ workspaceId: "demo" })
).pipe(
  Layer.provide(Clients),
  Layer.provide(CollectionStore.layerOpfs({ directory: "warp-issues-react" }))
)

export const AppRuntimeAtom = Atom.runtime(Collections)`

const atoms = `export const IssueItemsAtom = AppRuntimeAtom.atom(
  Stream.unwrap(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      const members = yield* MemberCollection
      return IssueItemsCollectionQuery({ issues, members }).pipe(
        CollectionQuery.stream
      )
    })
  )
)

export const UpdateIssueAtom = AppRuntimeAtom.fn(
  ({ id, patch }: { id: string; patch: IssuePatch }) =>
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      yield* issues.update(id, patch)
    })
)`

const component = `import { useAtomSet, useAtomValue } from "@effect/atom-react"
import { AsyncResult } from "effect/reactivity"

export const IssueBoard = () => {
  const items = useAtomValue(IssueItemsAtom)
  const update = useAtomSet(UpdateIssueAtom)
  const rows = AsyncResult.getOrElse(items, () => ({ rows: [] })).rows
  return (
    <ul>
      {rows.map((issue) => (
        <li key={issue.id}>
          <input
            type="checkbox"
            checked={issue.closed}
            onChange={(event) =>
              update({
                id: issue.id,
                patch: { closed: event.currentTarget.checked }
              })
            }
          />
          {issue.title} · {issue.assignee ?? "Unassigned"}
        </li>
      ))}
    </ul>
  )
}`

const main = `import { RegistryProvider } from "@effect/atom-react"

createRoot(document.getElementById("root")!).render(
  <RegistryProvider>
    <IssueBoard />
  </RegistryProvider>
)`

export const reactPage: typeof PageSchema.Type = {
  title: "React",
  summary:
    "In React, collections reach components through effect Atoms: a runtime Atom holds the collections, query Atoms stream rows, and function Atoms write.",
  sections: [
    {
      heading: "A runtime Atom for the collections",
      blocks: [
        {
          _tag: "Text",
          text: "Atom.runtime builds the collection layers once, for the whole app. Every Atom made from it can yield the collections, and they stay open while anything is mounted that reads them."
        },
        { _tag: "Code", title: "runtime.atom.ts", code: runtime, language: "ts" }
      ]
    },
    {
      heading: "Atoms for reads and writes",
      blocks: [
        {
          _tag: "Text",
          text: "runtime.atom over a CollectionQuery stream gives an Atom of the query's rows, updated on every change. runtime.fn wraps a write; calling it runs the collection's insert, update or delete, and its value is an AsyncResult that turns into a failure when the write is rolled back."
        },
        { _tag: "Code", title: "issue-board.atom.ts", code: atoms, language: "ts" }
      ]
    },
    {
      heading: "Components read with hooks",
      blocks: [
        {
          _tag: "Text",
          text: "@effect/atom-react's useAtomValue reads an Atom and useAtomSet gets a write. The rows a component sees already include pending writes, and roll back on their own, so React never holds optimistic state, a txid or a settle strategy."
        },
        {
          _tag: "Files",
          files: [
            { name: "issue-board.component.tsx", code: component, language: "ts" },
            { name: "main.tsx", code: main, language: "ts" }
          ]
        }
      ]
    },
    {
      heading: "Same collections, either client",
      blocks: [
        {
          _tag: "Text",
          text: "The example's effect-ui and React clients import the same collections package: the shapes, the collection services, the HttpApi client and the board's queries. Only the view layer differs, and either client runs against any of the three servers."
        }
      ]
    }
  ]
}
