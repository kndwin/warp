import { Match } from "effect"
import { isForStack } from "../../platform/content/content.pure.predicate.ts"
import { introductionFiles } from "./introduction.constant.ts"
import { syncDemoFileNames, syncDemoLogSize, syncDemoTitles } from "./sync-demo.constant.ts"
import type {
  ChangeSchema,
  GetChangedStateInputSchema,
  GetFilteredRowsInputSchema,
  GetOtherProjectInputSchema,
  GetScriptedChangeInputSchema,
  GetShapeRowsInputSchema,
  GetSyncDemoFilesInputSchema,
  GetVerdictInputSchema,
  IssueSchema,
  SyncStateSchema
} from "./sync-demo.schema.ts"

export const getVerdict = ({ projectId, before, after }: typeof GetVerdictInputSchema.Type) =>
  Match.value({ was: before?.projectId === projectId, is: after?.projectId === projectId }).pipe(
    Match.when({ was: false, is: false }, () => "skip" as const),
    Match.when({ was: false, is: true }, () => "insert" as const),
    Match.when({ was: true, is: false }, () => "delete" as const),
    Match.orElse(() => "update" as const)
  )

export const getShapeRows = ({ rows, projectId }: typeof GetShapeRowsInputSchema.Type) =>
  rows.filter((row) => row.projectId === projectId)

export const getFilteredRows = ({ rows, filter }: typeof GetFilteredRowsInputSchema.Type) =>
  rows.filter((row) =>
    Match.value(filter).pipe(
      Match.when("open", () => !row.closed),
      Match.when("closed", () => row.closed),
      Match.orElse(() => true)
    )
  )

export const getOtherProject = ({ projectId }: typeof GetOtherProjectInputSchema.Type) =>
  Match.value(projectId).pipe(
    Match.when("sync", () => "docs" as const),
    Match.orElse(() => "sync" as const)
  )

export const getChangedState = ({
  state,
  change
}: typeof GetChangedStateInputSchema.Type): typeof SyncStateSchema.Type => {
  const before = state.rows.find((row) => row.id === change.id) ?? null
  const added: typeof IssueSchema.Type = {
    id: String(state.seq),
    projectId: change.projectId,
    title: syncDemoTitles[state.seq % syncDemoTitles.length] ?? "New issue",
    closed: false
  }
  const after = Match.value(change.action).pipe(
    Match.when("add", () => added),
    Match.when("close", () =>
      Match.value(before).pipe(
        Match.when(null, () => null),
        Match.orElse((row) => ({ ...row, closed: !row.closed }))
      )
    ),
    Match.when("move", () =>
      Match.value(before).pipe(
        Match.when(null, () => null),
        Match.orElse((row) => ({ ...row, projectId: getOtherProject({ projectId: row.projectId }) }))
      )
    ),
    Match.orElse(() => null)
  )
  const id = after?.id ?? before?.id ?? change.id
  const rows = Match.value(after).pipe(
    Match.when(null, () => state.rows.filter((row) => row.id !== id)),
    Match.orElse((row) =>
      Match.value(before).pipe(
        Match.when(null, () => [...state.rows, row]),
        Match.orElse(() =>
          state.rows.map((current) =>
            Match.value(current.id === id).pipe(
              Match.when(true, () => row),
              Match.orElse(() => current)
            )
          )
        )
      )
    )
  )
  const entry = {
    seq: state.seq,
    issueId: id,
    action: change.action,
    a: getVerdict({ projectId: state.clients.a.projectId, before, after }),
    b: getVerdict({ projectId: state.clients.b.projectId, before, after })
  }
  return { ...state, rows, seq: state.seq + 1, log: [entry, ...state.log].slice(0, syncDemoLogSize) }
}

export const getScriptedChange = ({ state, step }: typeof GetScriptedChangeInputSchema.Type) => {
  const mine = state.clients.a.projectId
  const other = getOtherProject({ projectId: mine })
  const add: typeof ChangeSchema.Type = { action: "add", id: "", projectId: mine }
  const on = (action: (typeof ChangeSchema.Type)["action"], row: typeof IssueSchema.Type | undefined) =>
    Match.value(row).pipe(
      Match.when(undefined, () => add),
      Match.orElse((found) => ({ action, id: found.id, projectId: found.projectId }))
    )
  const shaped = getShapeRows({ rows: state.rows, projectId: mine })
  return Match.value(step % 7).pipe(
    Match.when(0, () => add),
    Match.when(1, () => on("close", getFilteredRows({ rows: shaped, filter: "open" })[0])),
    Match.when(2, () => ({ ...add, projectId: other })),
    Match.when(3, () => on("move", getShapeRows({ rows: state.rows, projectId: other }).at(-1))),
    Match.when(4, () => on("move", shaped[0])),
    Match.orElse(() => on("remove", state.rows[0]))
  )
}

export const getSyncDemoFiles = ({ stack }: typeof GetSyncDemoFilesInputSchema.Type) =>
  introductionFiles
    .filter((file) => syncDemoFileNames.includes(file.name) && isForStack({ item: file, stack }))
    .map(({ name, code, language }) => ({ name, code, language }))
