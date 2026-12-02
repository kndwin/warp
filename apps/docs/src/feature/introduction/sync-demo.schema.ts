import { UiSchema } from "@effect/ui"
import { Schema } from "effect"

export const ProjectSchema = Schema.Literals(["sync", "docs"])

export const IssueSchema = Schema.Struct({
  id: Schema.String,
  projectId: ProjectSchema,
  title: Schema.String,
  closed: Schema.Boolean
})

export const VerdictSchema = Schema.Literals(["insert", "update", "delete", "skip"])

export const ActionSchema = Schema.Literals(["add", "close", "move", "remove"])

export const LogEntrySchema = Schema.Struct({
  seq: Schema.Number,
  issueId: Schema.String,
  action: ActionSchema,
  verdict: VerdictSchema
})

export const SyncStateSchema = Schema.Struct({
  rows: Schema.Array(IssueSchema),
  projectId: ProjectSchema,
  log: Schema.Array(LogEntrySchema),
  seq: Schema.Number
})

export const ChangeSchema = Schema.Struct({ action: ActionSchema, id: Schema.String, projectId: ProjectSchema })

export const SyncDemoPropsSchema = Schema.Struct({ database: Schema.String })

export const SyncDemoModelSchema = Schema.Struct({
  ...SyncStateSchema.fields,
  playing: Schema.Boolean,
  step: Schema.Number
})

export const SyncDemoMessageSchema = UiSchema.TaggedEnum({
  PressedChange: { change: ChangeSchema },
  PickedProject: { projectId: ProjectSchema },
  PressedPlay: {},
  Ticked: {}
})

export const GetVerdictInputSchema = Schema.Struct({
  projectId: ProjectSchema,
  before: Schema.NullOr(IssueSchema),
  after: Schema.NullOr(IssueSchema)
})

export const GetShapeRowsInputSchema = Schema.Struct({ rows: Schema.Array(IssueSchema), projectId: ProjectSchema })

export const GetOpenRowsInputSchema = Schema.Struct({ rows: Schema.Array(IssueSchema) })

export const GetOtherProjectInputSchema = Schema.Struct({ projectId: ProjectSchema })

export const GetChangedStateInputSchema = Schema.Struct({ state: SyncStateSchema, change: ChangeSchema })

export const GetScriptedChangeInputSchema = Schema.Struct({ state: SyncStateSchema, step: Schema.Number })
