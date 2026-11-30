# rule: live query files

A `*.live-query.ts` file **defines a live query**: a join, filter, order and projection over open collections,
evaluated on the client with the same `CollectionExpression` compiler that SQL shape sources use.

```ts
export const TodoItemsQuery = ({ todos, users }: { readonly todos: Collection<Todo>; readonly users: Collection<User> }) =>
  LiveQuery.make({ from: { t: todos }, join: { with: { u: users }, on: … }, select: … })
```

- Every export is a function named `…Query` that takes the collections it reads as **one object**
  (`TodoItemsQuery({ todos, users })`) and returns `LiveQuery.make(…)`. Call sites then name each collection, and
  adding one never reorders the others.
- Its result rows are a Schema type from a `*.schema.ts`, so components can hold them in their model.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: building the query runs nothing; subscribing to
  its Stream does.

## ✅

```ts good
export const OpenQuery = ({ rows }: { readonly rows: ReadonlyArray<number> }) => rows
```

## ❌ a query without the suffix → function-names/prefix

```ts bad
export const openTodos = ({ rows }: { readonly rows: ReadonlyArray<number> }) => rows
```

## ❌ positional collections → live-query-files/object-input

```ts bad
export const JoinedQuery = (todos: ReadonlyArray<number>, users: ReadonlyArray<number>) => [...todos, ...users]
```
