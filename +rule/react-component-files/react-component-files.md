# rule: react component files

A `*.component.tsx` file holds **React components**. They read Atoms with `useAtomValue`, write with `useAtomSet` or
`useAtom` (`@effect/atom-react`), and keep only local UI state (`useState` for a draft) themselves.

```tsx
export const IssueBoard = () => {
  const items = useAtomValue(IssueItemsAtom)
  const insert = useAtomSet(InsertIssueAtom)
  …
}
```

- Every export is a PascalCase component. Helpers private to the file stay unexported.
- Data comes from `*.atom.ts` files (`+rule/atom-files/atom-files.md`), never from `fetch` or a collection directly.
- The repo-wide rules still apply: no comments, no ternaries (branch with `Match` or an early `return`), braces on
  every `if`, and types from Schemas.

## ✅

```tsx good path=packages/__rules__/src/hello.component.tsx
export const Hello = ({ name }: { readonly name: string }) => <p>Hello, {name}</p>
```

## ❌ a lowercase component → function-names/prefix

```tsx bad path=packages/__rules__/src/greeting.component.tsx
export const greeting = () => <p>Hi</p>
```
