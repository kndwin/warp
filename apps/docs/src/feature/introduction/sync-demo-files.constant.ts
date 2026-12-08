import type { CodeFileBlockSchema } from "../../platform/content/content.schema.ts"

const shapeFile = `import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"

export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String },
  row: Schema.Struct({
    id: Schema.String,
    projectId: Schema.String,
    title: Schema.String,
    closed: Schema.Boolean
  }),
  key: "id"
})`

const sqlSourceFile = `import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"
import { IssueShape } from "./issue.shape.ts"

export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) =>
    CollectionExpression.eq(row.projectId, params.projectId)
})`

const qbSourceFile = `import * as QbShape from "@warp/server-qb/qb-shape"
import { Column, Query, Table } from "effect-qb"
import { IssueShape } from "./issue.shape.ts"

export const IssueTable = Table.make("issues", {
  id: Column.text().pipe(Column.primaryKey),
  projectId: Column.text(),
  title: Column.text(),
  closed: Column.boolean()
})

export const IssueShapeSource = QbShape.make(IssueShape, {
  table: IssueTable,
  where: (params) => Query.eq(IssueTable.projectId, params.projectId)
})`

const reyloQueryFile = `select id, projectId, title, closed
from issues
where projectId = :projectId`

const reyloSourceFile = `import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { issuesByProject } from "./query.generated.ts"
import { IssueShape } from "./issue.shape.ts"

export const IssueShapeSource = ReyloShape.make(IssueShape, {
  table: "issues",
  query: issuesByProject
})`

const databaseFile = {
  sqlite: `import { SqliteClient } from "@effect/sql-sqlite-node"
import { ChangeFeed } from "@warp/server/change-feed"

export const Database = SqliteClient.layer({ filename: "issues.db" })
export const Feed = ChangeFeed.layer()`,
  postgres: `import { PgClient } from "@effect/sql-pg"
import { ChangeFeed } from "@warp/server/change-feed"

export const Database = PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })
export const Feed = ChangeFeed.layer()`,
  mysql: `import { MysqlClient } from "@effect/sql-mysql2"
import { ChangeFeed } from "@warp/server/change-feed"

export const Database = MysqlClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })
export const Feed = ChangeFeed.layer()`
}

const collectionFile = `import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { IssueShape } from "./issue.shape.ts"

export class IssueCollection extends DurableStreamCollection.Service<
  IssueCollection
>()("app/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => \`issues:\${projectId}\` }
}) {}

export const ClientA = IssueCollection.layer({ projectId: "web" })
export const ClientB = IssueCollection.layer({ projectId: "mobile" })`

const queryFile = `import * as CollectionQuery from "@warp/client/collection-query"
import * as CollectionExpression from "@warp/schema/collection-expression"
import { Match } from "effect"

export const IssuesCollectionQuery = ({ issues, filter }) => {
  const all = CollectionQuery.from({ issue: issues })
  return Match.value(filter).pipe(
    Match.when("all", () => all),
    Match.orElse(() =>
      all.pipe(
        CollectionQuery.where(({ issue }) =>
          CollectionExpression.eq(issue.closed, filter === "closed")
        )
      )
    )
  )
}`

const effectUiFile = `import { Subscription } from "@effect/ui"

export const subscriptions = (def: typeof IssuesDef) =>
  def.subscriptions(({ model }) => [
    Subscription.make(
      \`issues-\${model.filter}\`,
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          return IssuesCollectionQuery({ issues, filter: model.filter }).pipe(
            CollectionQuery.stream
          )
        })
      ).pipe(Stream.map(({ rows }) => Msg.Synced({ rows })))
    )
  ])

export const update = (def: typeof IssuesDef) =>
  def.update({
    Synced: ($, { rows }) => $.evolve({ rows }),
    PickedFilter: ($, { filter }) => $.evolve({ filter }),
    PressedNew: ($) => $.run(InsertIssueCommand.make({ title: "New issue" })),
    Toggled: ($, { id, closed }) =>
      $.run(UpdateIssueCommand.make({ id, patch: { closed } })),
    PressedMove: ($, { id, projectId }) =>
      $.run(UpdateIssueCommand.make({ id, patch: { projectId } }))
  })`

const reactFile = `import { useAtomSet, useAtomValue } from "@effect/atom-react"
import { AsyncResult } from "effect/reactivity"
import { useState } from "react"

const issuesAtom = (filter) =>
  AppRuntimeAtom.atom(
    Stream.unwrap(
      Effect.gen(function* () {
        const issues = yield* IssueCollection
        return IssuesCollectionQuery({ issues, filter }).pipe(CollectionQuery.stream)
      })
    )
  )

const other = (projectId) => (projectId === "web" ? "mobile" : "web")

const IssuesAtoms = {
  all: issuesAtom("all"),
  open: issuesAtom("open"),
  closed: issuesAtom("closed")
}

export const Issues = () => {
  const [filter, setFilter] = useState("all")
  const result = useAtomValue(IssuesAtoms[filter])
  const insert = useAtomSet(InsertIssueAtom)
  const update = useAtomSet(UpdateIssueAtom)
  const rows = AsyncResult.getOrElse(result, () => ({ rows: [] })).rows
  return (
    <section>
      <button onClick={() => insert("New issue")}>New issue</button>
      <ul>
        {rows.map((issue) => (
          <li key={issue.id}>
            <input
              type="checkbox"
              checked={issue.closed}
              onChange={() => update({ id: issue.id, patch: { closed: !issue.closed } })}
            />
            {issue.title}
            <button onClick={() => update({ id: issue.id, patch: { projectId: other(issue.projectId) } })}>
              → {other(issue.projectId)}
            </button>
          </li>
        ))}
      </ul>
      <nav>
        {["all", "open", "closed"].map((name) => (
          <button key={name} onClick={() => setFilter(name)}>{name}</button>
        ))}
      </nav>
    </section>
  )
}`

export const syncDemoFiles: ReadonlyArray<typeof CodeFileBlockSchema.Type> = [
  { name: "issue.shape.ts", code: shapeFile, language: "ts" },
  { name: "issues-by-project.sql", code: reyloQueryFile, language: "sql", query: "reylo" },
  { name: "issue.shape-source.ts", code: sqlSourceFile, language: "ts", query: "sql" },
  { name: "issue.shape-source.ts", code: qbSourceFile, language: "ts", query: "qb" },
  { name: "issue.shape-source.ts", code: reyloSourceFile, language: "ts", query: "reylo" },
  ...(["sqlite", "postgres", "mysql"] as const).map((database) => ({
    name: "database.ts",
    code: databaseFile[database],
    language: "ts" as const,
    database
  })),
  { name: "issue.collection.ts", code: collectionFile, language: "ts" },
  { name: "issue.collection-query.ts", code: queryFile, language: "ts" },
  { name: "issues.ts", code: effectUiFile, language: "ts", client: "effect-ui" },
  { name: "issues.tsx", code: reactFile, language: "ts", client: "react" }
]
