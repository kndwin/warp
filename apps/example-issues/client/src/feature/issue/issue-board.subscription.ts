import { Subscription } from "@effect/ui"
import * as CollectionQuery from "@warp/client/collection-query"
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
          return CollectionQuery.from({ issue: issues }).pipe(
            CollectionQuery.leftJoin({ member: members }, ({ issue, member }) =>
              CollectionExpression.eq(issue.assigneeId, member.id)
            ),
            CollectionQuery.orderBy(({ issue }) => [issue.closed, issue.title]),
            CollectionQuery.select(({ issue, member }): typeof IssueItemSchema.Type => ({
              id: issue.id,
              title: issue.title,
              closed: issue.closed,
              assignee: member?.name ?? null
            })),
            CollectionQuery.stream
          )
        })
      ).pipe(Stream.map(({ status, rows }) => IssueBoardMessageSchema.Synced({ status, rows })))
    ),
    Subscription.make(
      "project-name",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const projects = yield* ProjectCollection
          return CollectionQuery.from({ project: projects }).pipe(
            CollectionQuery.where(({ project }) => CollectionExpression.eq(project.id, issues.params.projectId)),
            CollectionQuery.select(({ project }) => project.name),
            CollectionQuery.stream
          )
        })
      ).pipe(Stream.map(({ rows }) => IssueBoardMessageSchema.NamedProject({ project: rows[0] ?? "" })))
    )
  ])
