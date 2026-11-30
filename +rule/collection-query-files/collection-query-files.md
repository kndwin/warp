# rule: collection query files

A `*.collection-query.ts` file **defines a collection query**: a join, filter, order and projection over open collections,
evaluated on the client with the same `CollectionExpression` compiler that SQL shape sources use.

A collection query is a pipe of steps, each a function from query to query. Aliases flow through, so later steps
destructure them; `CollectionQuery.stream` runs it as a `Stream<{ status, rows }>`:

```ts
export const TodoItemsCollectionQuery = ({
  todos,
  users
}: {
  readonly todos: TodoCollection
  readonly users: UserCollection
}) =>
  CollectionQuery.from({ todo: todos }).pipe(
    CollectionQuery.leftJoin({ user: users }, ({ todo, user }) => CollectionExpression.eq(todo.assigneeId, user.id)),
    CollectionQuery.where(({ todo }) => CollectionExpression.eq(todo.done, false)),
    CollectionQuery.orderBy(({ todo }) => [todo.title]),
    CollectionQuery.select(({ todo, user }) => ({ id: todo.id, title: todo.title, assignee: user?.name ?? null }))
  )
```

- Steps: `from`, any number of `innerJoin` / `leftJoin` (a left join's alias may be `undefined` in `select`),
  `where` (several combine with `and`), `orderBy` and `select`. Without `select`, rows are the aliased records.
- A step is a value, so it can be named and reused (`const openOnly = CollectionQuery.where(…)`), and a query is a source:
  `CollectionQuery.from({ open: openIssues })` reads another query's rows.
- An equality join (`eq(a.x, b.y)`) uses a hash index; any other `on` tests every pair.

- Every export is a function named `…CollectionQuery` that takes the collections it reads as **one object**
  (`TodoItemsCollectionQuery({ todos, users })`) and returns the query. Call sites then name each collection, and
  adding one never reorders the others.
- Its result rows are a Schema type from a `*.schema.ts`, so components can hold them in their model.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: building the query runs nothing; subscribing to
  its Stream does.

## ✅

```ts good
export const OpenCollectionQuery = ({ rows }: { readonly rows: ReadonlyArray<number> }) => rows
```

## ❌ a query without the suffix → function-names/prefix

```ts bad
export const openTodos = ({ rows }: { readonly rows: ReadonlyArray<number> }) => rows
```

## ❌ positional collections → collection-query-files/object-input

```ts bad
export const JoinedQuery = (todos: ReadonlyArray<number>, users: ReadonlyArray<number>) => [...todos, ...users]
```
