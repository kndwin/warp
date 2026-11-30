import { Subscription } from "@effect/ui"
import * as LiveQuery from "@warp/client/live-query"
import * as CollectionExpression from "@warp/schema/collection-expression"
import { Effect, Stream } from "effect"
import { MemberCollection } from "../member/member.collection.ts"
import { ProjectCollection } from "../project/project.collection.ts"
import type { IssueBoardDef } from "./issue-board.component.ts"
import { IssueBoardMessageSchema } from "./issue-board.schema.ts"
import { IssueCollection } from "./issue.collection.ts"
import type { IssueItemSchema } from "./issue.schema.ts"

export const subscriptions = (def: typeof IssueBoardDef) =>
  def.subscriptions(() => [
    Subscription.make(
      "issue-items",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const members = yield* MemberCollection
          return LiveQuery.make({
            from: { issue: issues },
            join: {
              with: { member: members },
              on: (columns) => CollectionExpression.eq(columns.issue.assigneeId, columns.member.id),
              kind: "left"
            },
            orderBy: (columns) => [columns.issue.closed, columns.issue.title],
            select: ({ issue, member }): typeof IssueItemSchema.Type => ({
              id: issue.id,
              title: issue.title,
              closed: issue.closed,
              assignee: member?.name ?? null
            })
          })
        })
      ).pipe(Stream.map(({ status, rows }) => IssueBoardMessageSchema.Synced({ status, rows })))
    ),
    Subscription.make(
      "project-name",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const projects = yield* ProjectCollection
          return LiveQuery.make({
            from: { project: projects },
            where: (columns) => CollectionExpression.eq(columns.project.id, issues.params.projectId),
            select: ({ project }) => project.name
          })
        })
      ).pipe(Stream.map(({ rows }) => IssueBoardMessageSchema.NamedProject({ project: rows[0] ?? "" })))
    )
  ])
