import * as CollectionQuery from "@warp/client/collection-query"
import type { IssueShape, MemberShape, ProjectShape } from "@warp/example-issues-shared/domain-shape"
import type * as Shape from "@warp/schema/shape"
import * as CollectionExpression from "@warp/schema/collection-expression"
import type { IssueItemSchema } from "./issue.schema.ts"

export const IssueItemsCollectionQuery = ({
  issues,
  members
}: {
  readonly issues: CollectionQuery.Source<Shape.Row<typeof IssueShape>>
  readonly members: CollectionQuery.Source<Shape.Row<typeof MemberShape>>
}) =>
  CollectionQuery.from({ issue: issues }).pipe(
    CollectionQuery.leftJoin({ member: members }, ({ issue, member }) =>
      CollectionExpression.eq(issue.assigneeId, member.id)
    ),
    CollectionQuery.orderBy(({ issue }) => [issue.closed, issue.title]),
    CollectionQuery.select(({ issue, member }): typeof IssueItemSchema.Type => ({
      id: issue.id,
      title: issue.title,
      closed: issue.closed,
      assignee: member?.name ?? null
    }))
  )

export const ProjectNameCollectionQuery = ({
  projects,
  projectId
}: {
  readonly projects: CollectionQuery.Source<Shape.Row<typeof ProjectShape>>
  readonly projectId: string
}) =>
  CollectionQuery.from({ project: projects }).pipe(
    CollectionQuery.where(({ project }) => CollectionExpression.eq(project.id, projectId)),
    CollectionQuery.select(({ project }) => project.name)
  )
