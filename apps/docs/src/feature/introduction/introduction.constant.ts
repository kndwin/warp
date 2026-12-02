import type { BlockSchema, CodeFileBlockSchema, PageSchema } from "../../platform/content/content.schema.ts"

const shapeFile = `import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"

export const IssueRowSchema = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  closed: Schema.Boolean
})

export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String },
  row: IssueRowSchema,
  key: "id"
})`

const sqlSourceFile = `import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"
import { IssueShape } from "./domain.shape.ts"

export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) =>
    CollectionExpression.eq(row.projectId, params.projectId)
})`

const qbTableFile = `import { Column, Table } from "effect-qb"

export const IssueTable = Table.make("issues", {
  id: Column.text().pipe(Column.primaryKey),
  projectId: Column.text(),
  assigneeId: Column.text().pipe(Column.nullable),
  title: Column.text(),
  closed: Column.boolean()
})`

const qbSourceFile = `import * as QbShape from "@warp/server-qb/qb-shape"
import { Query } from "effect-qb"
import { IssueShape } from "./domain.shape.ts"
import { IssueTable } from "./issue.table.ts"

export const IssueShapeSource = QbShape.make(IssueShape, {
  table: IssueTable,
  where: (params) => Query.eq(IssueTable.projectId, params.projectId)
})`

const reyloQueryFile = `select id, projectId, assigneeId, title, closed
from issues
where projectId = :projectId`

const reyloSourceFile = `import * as ReyloShape from "@warp/server-reylo/reylo-shape"
import { issuesByProject } from "./query.generated.ts"
import { IssueShape } from "./domain.shape.ts"

export const IssueShapeSource = ReyloShape.make(IssueShape, {
  table: "issues",
  query: issuesByProject
})`

const databaseFile = {
  sqlite: `import { SqliteClient } from "@effect/sql-sqlite-node"
import { ChangeFeed } from "@warp/server/change-feed"

export const Database = SqliteClient.layer({ filename: "issues.db" })
export const Feed = ChangeFeed.sqlite`,
  postgres: `import { PgClient } from "@effect/sql-pg"
import { ChangeFeed } from "@warp/server/change-feed"

export const Database = PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })
export const Feed = ChangeFeed.postgres`,
  mysql: `import { MysqlClient } from "@effect/sql-mysql2"
import { ChangeFeed } from "@warp/server/change-feed"

export const Database = MysqlClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })
export const Feed = ChangeFeed.mysql`
}

const collectionFile = `import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import { IssueShape } from "./domain.shape.ts"

export class IssueCollection extends DurableStreamCollection.Service<
  IssueCollection
>()("app/Issue", {
  shape: IssueShape,
  persist: { key: ({ projectId }) => \`issues:\${projectId}\` }
}) {}

// IssueCollection.layer({ projectId: "sync" })`

const queryFile = `import * as CollectionQuery from "@warp/client/collection-query"
import * as CollectionExpression from "@warp/schema/collection-expression"

export const OpenIssuesCollectionQuery = ({ issues, members }) =>
  CollectionQuery.from({ issue: issues }).pipe(
    CollectionQuery.leftJoin({ member: members }, ({ issue, member }) =>
      CollectionExpression.eq(issue.assigneeId, member.id)
    ),
    CollectionQuery.where(({ issue }) =>
      CollectionExpression.eq(issue.closed, false)
    ),
    CollectionQuery.select(({ issue, member }) => ({
      title: issue.title,
      assignee: member?.name ?? null
    }))
  )`

const effectUiViewFile = `import { Subscription } from "@effect/ui"

export const subscriptions = (def: typeof IssueBoardDef) =>
  def.subscriptions(() => [
    Subscription.make(
      "open-issues",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const members = yield* MemberCollection
          return OpenIssuesCollectionQuery({ issues, members }).pipe(
            CollectionQuery.stream
          )
        })
      ).pipe(Stream.map(({ rows }) => IssueBoardMessageSchema.Synced({ rows })))
    )
  ])`

const reactViewFile = `import { useAtomValue } from "@effect/atom-react"
import { AsyncResult } from "effect/reactivity"

const OpenIssuesAtom = AppRuntimeAtom.atom(
  Stream.unwrap(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      const members = yield* MemberCollection
      return OpenIssuesCollectionQuery({ issues, members }).pipe(
        CollectionQuery.stream
      )
    })
  )
)

export const OpenIssues = () => {
  const result = useAtomValue(OpenIssuesAtom)
  const rows = AsyncResult.getOrElse(result, () => ({ rows: [] })).rows
  return <ul>{rows.map((issue) => <li key={issue.title}>{issue.title}</li>)}</ul>
}`

export const introductionFiles: ReadonlyArray<typeof CodeFileBlockSchema.Type> = [
  { name: "domain.shape.ts", code: shapeFile, language: "ts" },
  { name: "issue.shape-source.ts", code: sqlSourceFile, language: "ts", query: "sql" },
  { name: "issue.table.ts", code: qbTableFile, language: "ts", query: "qb" },
  { name: "issue.shape-source.ts", code: qbSourceFile, language: "ts", query: "qb" },
  { name: "issues-by-project.sql", code: reyloQueryFile, language: "sql", query: "reylo" },
  { name: "issue.shape-source.ts", code: reyloSourceFile, language: "ts", query: "reylo" },
  ...(["sqlite", "postgres", "mysql"] as const).map((database) => ({
    name: "database.ts",
    code: databaseFile[database],
    language: "ts" as const,
    database
  })),
  { name: "issue.collection.ts", code: collectionFile, language: "ts" },
  { name: "issue.collection-query.ts", code: queryFile, language: "ts" },
  { name: "issue-board.subscription.ts", code: effectUiViewFile, language: "ts", client: "effect-ui" },
  { name: "open-issues.tsx", code: reactViewFile, language: "ts", client: "react" }
]

export const introductionCode: typeof BlockSchema.Type = { _tag: "Files", files: introductionFiles }

export const introductionPage: typeof PageSchema.Type = {
  title: "warp",
  summary: "An Effect-native sync engine.",
  sections: [{ heading: "How it fits", blocks: [introductionCode] }]
}
