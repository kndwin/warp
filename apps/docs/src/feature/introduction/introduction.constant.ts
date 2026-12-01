import type { BlockSchema, PageSchema } from "../../platform/content/content.schema.ts"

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

const sourceFile = `import * as CollectionExpression from "@warp/schema/collection-expression"
import * as SqlShape from "@warp/server/sql-shape"
import { IssueShape } from "./domain.shape.ts"

export const IssueShapeSource = SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) =>
    CollectionExpression.eq(row.projectId, params.projectId)
})`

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

export const introductionCode: typeof BlockSchema.Type = {
  _tag: "Files",
  files: [
    { name: "domain.shape.ts", code: shapeFile, language: "ts" },
    { name: "issue.shape-source.ts", code: sourceFile, language: "ts" },
    { name: "issue.collection.ts", code: collectionFile, language: "ts" },
    { name: "issue.collection-query.ts", code: queryFile, language: "ts" }
  ]
}

export const introductionPage: typeof PageSchema.Type = {
  title: "warp",
  summary: "An Effect-native sync engine.",
  sections: [{ heading: "How it fits", blocks: [introductionCode] }]
}
