import { Command } from "@effect/ui"
import { Effect, Schema } from "effect"
import { IssueBoardMessageSchema } from "./issue-board.schema.ts"
import { IssueCollection } from "@warp/example-issues-collections/issue-collection"

const settled = Effect.match({
  onSuccess: () => IssueBoardMessageSchema.Settled(),
  onFailure: (e: { readonly reason: string }) => IssueBoardMessageSchema.Failed({ reason: e.reason })
})

export class InsertIssueCommand extends Command.Service<InsertIssueCommand>()("issues/InsertIssue", {
  args: { title: Schema.String },
  success: IssueBoardMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      return ({ title }) =>
        issues
          .insert({
            id: crypto.randomUUID(),
            projectId: issues.params.projectId,
            assigneeId: null,
            title,
            closed: false
          })
          .pipe(settled)
    })
  )
}

export class UpdateIssueCommand extends Command.Service<UpdateIssueCommand>()("issues/UpdateIssue", {
  args: {
    id: Schema.String,
    patch: Schema.Struct({ closed: Schema.optionalKey(Schema.Boolean), projectId: Schema.optionalKey(Schema.String) })
  },
  success: IssueBoardMessageSchema
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const issues = yield* IssueCollection
      return ({ id, patch }) => issues.update(id, patch).pipe(settled)
    })
  )
}
