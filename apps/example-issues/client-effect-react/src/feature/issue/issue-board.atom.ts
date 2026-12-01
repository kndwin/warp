import * as CollectionQuery from "@warp/client/collection-query"
import { IssueCollection } from "@warp/example-issues-collections/issue-collection"
import {
  IssueItemsCollectionQuery,
  ProjectNameCollectionQuery
} from "@warp/example-issues-collections/issue-collection-query"
import { MemberCollection } from "@warp/example-issues-collections/member-collection"
import { ProjectCollection } from "@warp/example-issues-collections/project-collection"
import { Effect, Stream } from "effect"
import { AppRuntimeAtom } from "../../platform/runtime/runtime.atom.ts"

export const IssueItemsAtom = AppRuntimeAtom.atom(
  Stream.unwrap(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      const members = yield* MemberCollection
      return IssueItemsCollectionQuery({ issues, members }).pipe(CollectionQuery.stream)
    })
  )
)

export const ProjectNameAtom = AppRuntimeAtom.atom(
  Stream.unwrap(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      const projects = yield* ProjectCollection
      return ProjectNameCollectionQuery({ projects, projectId: issues.params.projectId }).pipe(CollectionQuery.stream)
    })
  ).pipe(Stream.map(({ rows }) => rows[0] ?? ""))
)

export const InsertIssueAtom = AppRuntimeAtom.fn((title: string) =>
  Effect.gen(function* () {
    const issues = yield* IssueCollection
    yield* issues.insert({
      id: crypto.randomUUID(),
      projectId: issues.params.projectId,
      assigneeId: null,
      title,
      closed: false
    })
  })
)

export const UpdateIssueAtom = AppRuntimeAtom.fn(
  ({
    id,
    patch
  }: {
    readonly id: string
    readonly patch: { readonly closed?: boolean; readonly projectId?: string }
  }) =>
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      yield* issues.update(id, patch)
    })
)
