import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { StackSchema } from "../../platform/look/look.schema.ts"
import { LanguageSchema } from "../../platform/ui/code-block.schema.ts"

export const ProjectSchema = Schema.Literals(["web", "mobile"])

export const ClientIdSchema = Schema.Literals(["a", "b"])

export const FilterSchema = Schema.Literals(["all", "open", "closed"])

export const IssueSchema = Schema.Struct({
  id: Schema.String,
  projectId: ProjectSchema,
  title: Schema.String,
  closed: Schema.Boolean
})

export const VerdictSchema = Schema.Literals(["insert", "update", "delete", "skip"])

export const ActionSchema = Schema.Literals(["add", "close", "move", "remove"])

export const ClientViewSchema = Schema.Struct({ projectId: ProjectSchema, filter: FilterSchema })

export const ClientsSchema = Schema.Struct({ a: ClientViewSchema, b: ClientViewSchema })

export const LogEntrySchema = Schema.Struct({
  seq: Schema.Number,
  issueId: Schema.String,
  action: ActionSchema,
  a: VerdictSchema,
  b: VerdictSchema
})

export const SyncStateSchema = Schema.Struct({
  rows: Schema.Array(IssueSchema),
  clients: ClientsSchema,
  log: Schema.Array(LogEntrySchema),
  seq: Schema.Number
})

export const ChangeSchema = Schema.Struct({ action: ActionSchema, id: Schema.String, projectId: ProjectSchema })

export const SyncDemoFileSchema = Schema.Struct({
  name: Schema.String,
  code: Schema.String,
  language: LanguageSchema
})

export const SyncDemoPropsSchema = Schema.Struct({
  database: Schema.String,
  files: Schema.Array(SyncDemoFileSchema)
})

export const SyncDemoModelSchema = Schema.Struct({
  ...SyncStateSchema.fields,
  playing: Schema.Boolean,
  step: Schema.Number
})

export const SyncDemoMessageSchema = UiSchema.TaggedEnum({
  PressedChange: { change: ChangeSchema },
  PickedProject: { client: ClientIdSchema, projectId: ProjectSchema },
  PickedFilter: { client: ClientIdSchema, filter: FilterSchema },
  PressedPlay: {},
  Ticked: {}
})

export const GetVerdictInputSchema = Schema.Struct({
  projectId: ProjectSchema,
  before: Schema.NullOr(IssueSchema),
  after: Schema.NullOr(IssueSchema)
})

export const GetShapeRowsInputSchema = Schema.Struct({ rows: Schema.Array(IssueSchema), projectId: ProjectSchema })

export const GetFilteredRowsInputSchema = Schema.Struct({ rows: Schema.Array(IssueSchema), filter: FilterSchema })

export const GetOtherProjectInputSchema = Schema.Struct({ projectId: ProjectSchema })

export const GetChangedStateInputSchema = Schema.Struct({ state: SyncStateSchema, change: ChangeSchema })

export const GetScriptedChangeInputSchema = Schema.Struct({ state: SyncStateSchema, step: Schema.Number })

export const GetSyncDemoFilesInputSchema = Schema.Struct({ stack: StackSchema })
