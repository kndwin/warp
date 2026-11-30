import { Match } from "effect"
import { InsertIssueCommand, UpdateIssueCommand } from "./issue-board.command.ts"
import type { IssueBoardDef } from "./issue-board.component.ts"

export const update = (def: typeof IssueBoardDef) =>
  def.update({
    Synced: ($, { status, rows }) => $.evolve({ status, rows }),
    NamedProject: ($, { project }) => $.evolve({ project }),
    ChangedDraft: ($, { value }) => $.evolve({ draft: value }),
    PressedAdd: ($) =>
      Match.value($.model.draft.trim()).pipe(
        Match.when("", () => $.model),
        Match.orElse((title) => $.evolve({ draft: "", error: "" }).run(InsertIssueCommand.make({ title })))
      ),
    Toggled: ($, { id, closed }) => $.evolve({ error: "" }).run(UpdateIssueCommand.make({ id, patch: { closed } })),
    PressedMove: ($, { id }) =>
      $.evolve({ error: "" }).run(UpdateIssueCommand.make({ id, patch: { projectId: "demo-docs" } })),
    Settled: ($) => $.model,
    Failed: ($, { reason }) => $.evolve({ error: reason })
  })
