# rule: live query files

A `*.live-query.ts` file **defines a live query**: a join, filter, order and projection over open collections,
evaluated on the client with the same `CollectionExpression` compiler that SQL shape sources use.

A live query is a pipe of steps, each a function from query to query. Aliases flow through, so later steps
destructure them; `LiveQuery.stream` runs it as a `Stream<{ status, rows }>`:

```ts
export const TodoItemsQuery = ({ todos, users }: { readonly todos: TodoCollection; readonly users: UserCollection }) =>
  LiveQuery.from({ todo: todos }).pipe(
    LiveQuery.leftJoin({ user: users }, ({ todo, user }) => CollectionExpression.eq(todo.assigneeId, user.id)),
    LiveQuery.where(({ todo }) => CollectionExpression.eq(todo.done, false)),
    LiveQuery.orderBy(({ todo }) => [todo.title]),
    LiveQuery.select(({ todo, user }) => ({ id: todo.id, title: todo.title, assignee: user?.name ?? null }))
  )
```

- Steps: `from`, any number of `innerJoin` / `leftJoin` (a left join's alias may be `undefined` in `select`),
  `where` (several combine with `and`), `orderBy` and `select`. Without `select`, rows are the aliased records.
- A step is a value, so it can be named and reused (`const openOnly = LiveQuery.where(…)`), and a query is a source:
  `LiveQuery.from({ open: openIssues })` reads another query's rows.
- An equality join (`eq(a.x, b.y)`) uses a hash index; any other `on` tests every pair.

- Every export is a function named `…Query` that takes the collections it reads as **one object**
  (`TodoItemsQuery({ todos, users })`) and returns the query. Call sites then name each collection, and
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
