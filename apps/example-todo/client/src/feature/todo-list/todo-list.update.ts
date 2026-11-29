import { Match } from "effect"
import { AddTodo, CompleteTodo } from "./todo-list.command.ts"
import { TodoListDef } from "./todo-list.define.ts"

export const update = TodoListDef.update({
  Synced: ($, { status, rows }) => $.evolve({ status, rows }),
  ChangedDraft: ($, { value }) => $.evolve({ draft: value }),
  PressedAdd: ($) =>
    Match.value($.model.draft.trim()).pipe(
      Match.when("", () => $.model),
      Match.orElse((title) => $.evolve({ draft: "", error: "" }).run(AddTodo.make({ title })))
    ),
  Completed: ($, { id }) => $.evolve({ error: "" }).run(CompleteTodo.make({ id })),
  Settled: ($) => $.model,
  Failed: ($, { reason }) => $.evolve({ error: reason })
})
