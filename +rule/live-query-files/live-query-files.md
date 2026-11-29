# rule: live query files

A `*.live-query.ts` file **defines a live query**: a join, filter, order and projection over open collections,
evaluated on the client with the same `Expr` compiler as shapes.

```ts
export const TodoItemsQuery = (todos: Collection<Todo>, users: Collection<User>) =>
  LiveQuery.make({ from: { t: todos }, join: { with: { u: users }, on: … }, select: … })
```

- Every export is a function named `…Query` that takes the collections it reads and returns `LiveQuery.make(…)`.
- Its result rows are a Schema type from a `*.schema.ts`, so components can hold them in their model.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: building the query runs nothing; subscribing to
  its Stream does.

## ✅

```ts good
export const OpenQuery = (rows: ReadonlyArray<number>) => rows
```

## ❌ a query without the suffix → function-names/prefix

```ts bad
export const openTodos = (rows: ReadonlyArray<number>) => rows
```
