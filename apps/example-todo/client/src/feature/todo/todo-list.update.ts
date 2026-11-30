import { Match } from "effect"
import { DeleteTodoCommand, InsertTodoCommand, UpdateTodoCommand } from "./todo-list.command.ts"
import type { TodoListDef } from "./todo-list.component.ts"

export const update = (def: typeof TodoListDef) =>
  def.update({
    Synced: ($, { status, rows }) => $.evolve({ status, rows }),
    ChangedDraft: ($, { value }) => $.evolve({ draft: value }),
    PressedAdd: ($) =>
      Match.value($.model.draft.trim()).pipe(
        Match.when("", () => $.model),
        Match.orElse((title) => $.evolve({ draft: "", error: "" }).run(InsertTodoCommand.make({ title })))
      ),
    Toggled: ($, { id, done }) => $.evolve({ error: "" }).run(UpdateTodoCommand.make({ id, patch: { done } })),
    PressedDelete: ($, { id }) => $.evolve({ error: "" }).run(DeleteTodoCommand.make({ id })),
    Settled: ($) => $.model,
    Failed: ($, { reason }) => $.evolve({ error: reason })
  })
