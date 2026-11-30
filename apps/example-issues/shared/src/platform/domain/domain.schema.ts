import { Schema } from "effect"

export const IssueRowSchema = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  closed: Schema.Boolean
})

export const ProjectRowSchema = Schema.Struct({
  id: Schema.String,
  workspaceId: Schema.String,
  name: Schema.String
})

export const MemberRowSchema = Schema.Struct({
  id: Schema.String,
  workspaceId: Schema.String,
  name: Schema.String
})

export const IssuePatchSchema = Schema.Struct({
  title: Schema.optionalKey(Schema.String),
  closed: Schema.optionalKey(Schema.Boolean),
  projectId: Schema.optionalKey(Schema.String)
})

export class IssueRejected extends Schema.TaggedError<IssueRejected>()("IssueRejected", {
  reason: Schema.String
}) {}

export class MemberNotFound extends Schema.TaggedError<MemberNotFound>()("MemberNotFound", {
  id: Schema.String
}) {}
