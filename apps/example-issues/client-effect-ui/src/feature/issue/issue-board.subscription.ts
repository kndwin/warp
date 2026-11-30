import { Subscription } from "@effect/ui"
import * as CollectionQuery from "@warp/client/collection-query"
import { IssueCollection } from "@warp/example-issues-collections/issue-collection"
import {
  IssueItemsCollectionQuery,
  ProjectNameCollectionQuery
} from "@warp/example-issues-collections/issue-collection-query"
import { MemberCollection } from "@warp/example-issues-collections/member-collection"
import { ProjectCollection } from "@warp/example-issues-collections/project-collection"
import { Effect, Stream } from "effect"
import type { IssueBoardDef } from "./issue-board.component.ts"
import { IssueBoardMessageSchema } from "./issue-board.schema.ts"

export const subscriptions = (def: typeof IssueBoardDef) =>
  def.subscriptions(() => [
    Subscription.make(
      "issue-items",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const members = yield* MemberCollection
          return IssueItemsCollectionQuery({ issues, members }).pipe(CollectionQuery.stream)
        })
      ).pipe(Stream.map(({ status, rows }) => IssueBoardMessageSchema.Synced({ status, rows })))
    ),
    Subscription.make(
      "project-name",
      Stream.unwrap(
        Effect.gen(function* () {
          const issues = yield* IssueCollection
          const projects = yield* ProjectCollection
          return ProjectNameCollectionQuery({ projects, projectId: issues.params.projectId }).pipe(
            CollectionQuery.stream
          )
        })
      ).pipe(Stream.map(({ rows }) => IssueBoardMessageSchema.NamedProject({ project: rows[0] ?? "" })))
    )
  ])
