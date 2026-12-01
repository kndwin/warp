# rule: shape source files

A `*.shape-source.ts` file, on a server, **implements a shape contract**: it says which table a shape reads, how its
filter is written, and so which rows a client with given params sees. The contract itself (`Shape.make` with
`params`, `row` and `key`) is shared and lives in a `*.shape.ts` in the app's `shared` package (`+rule/shape-files/shape-files.md`).

```ts
export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) => CollectionExpression.eq(row.projectId, params.projectId)
})
```

- Every export is a shape source named `…ShapeSource`, made by an adapter. Adapters:

  | adapter                         | package                          | filter                                                                      |
  | :------------------------------ | :------------------------------- | :-------------------------------------------------------------------------- |
  | `SqlShape.make(shape, { … })`   | `@warp/server/sql-shape`         | `where: (row, params) => CollectionExpression`, typed by the contract's row |
  |                                 |                                  | or `whereSql: (sql, params) => sql\`…\``, a raw `Statement` fragment        |
  | `QbShape.make(shape, { … })`    | `@warp/server-qb/qb-shape`       | `where: (params) => Query.eq(Table.column, …)`, over an effect-qb table     |
  | `ReyloShape.make(shape, { … })` | `@warp/server-reylo/reylo-shape` | `query: issuesByProject`, a `.sql` file typed by reylo (any Standard Query) |

  `QbShape` also checks at compile time that the contract's row fits the table, and `ReyloShape` that the query's
  params and rows fit the contract.

- The server lists its sources once, `ShapeSources.layer([IssueShapeSource, MemberShapeSource])`, and Warp's
  outbox migration installs its trigger on each source's table.
- Warp only talks to a source through `ShapeSource` (`snapshot`, `matches`, `writes`), so sources from different
  adapters mix in one app. Fan-out asks each source which changed rows match, so filters keep their database's own
  semantics.
- It is a data module, so `+rule/pure-files/pure-files.md` applies: declaring a source runs nothing; the
  `ShapeSources` layer builds it.

## ✅

```ts good path=packages/__rules__/src/note.shape-source.ts
import * as SqlShape from "@warp/server/sql-shape"

export const NoteShapeSource = SqlShape.make(null as never, { table: "notes", whereSql: (sql) => sql`true` })
```

## ❌ a source without the suffix → function-names/prefix

```ts bad path=packages/__rules__/src/memo.shape-source.ts
import * as SqlShape from "@warp/server/sql-shape"

export const memos = SqlShape.make(null as never, { table: "memos", whereSql: (sql) => sql`true` })
```
