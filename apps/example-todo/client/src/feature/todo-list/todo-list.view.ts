import { Match } from "effect"
import { Button } from "../../platform/ui/button.ts"
import { Checkbox } from "../../platform/ui/checkbox.ts"
import { Input } from "../../platform/ui/input.ts"
import { Layout, LayoutContent, LayoutHeader } from "../../platform/ui/layout.ts"
import { Separator } from "../../platform/ui/separator.ts"
import { HStack, VStack } from "../../platform/ui/stack.ts"
import { Text } from "../../platform/ui/text.ts"
import { TodoListDef } from "./todo-list.define.ts"
import { TodoListMessageSchema as Msg } from "./todo-list.schema.ts"

export const view = TodoListDef.view((h, model) =>
  Layout(h.div).children(
    LayoutHeader(h.header).children(
      HStack(h.div, { justify: "between", align: "center", gap: "2" }).children(
        Text(h.h1, { size: "5", weight: "semibold" }).children("Todos"),
        Text(h.span, { size: "1", tone: "muted" }).children(
          Match.value(model.status).pipe(
            Match.when("loading", () => "Syncing…"),
            Match.when("error", () => "Offline, retrying"),
            Match.when("ready", () => `${model.rows.length} open`),
            Match.exhaustive
          )
        )
      )
    ),
    LayoutContent(h.main).children(
      VStack(h.div, { gap: "3" }).children(
        HStack(h.form, { gap: "2", align: "end" })
          .on("submit", () => Msg.PressedAdd())
          .children(
            Input(h, {
              label: "New todo",
              placeholder: "What needs doing?",
              value: model.draft,
              onUpdate: ({ value }) => Msg.ChangedDraft({ value })
            }),
            Button(h, { tone: "primary", onPress: Msg.PressedAdd(), children: "Add" })
          ),
        Separator(h),
        Match.value(model.rows.length).pipe(
          Match.when(0, () => Text(h.p, { size: "2", tone: "muted" }).children("Nothing open.")),
          Match.orElse(() =>
            VStack(h.div, { gap: "2" })
              .attr("role", "list")
              .attr("aria-label", "Open todos")
              .children(
                ...model.rows.map((todo) =>
                  HStack(h.div, { gap: "2", align: "center", justify: "between" })
                    .key(todo.id)
                    .attr("role", "listitem")
                    .children(
                      Checkbox(h, {
                        key: todo.id,
                        checked: false,
                        label: todo.title,
                        onToggle: () => Msg.Completed({ id: todo.id })
                      }),
                      Text(h.span, { size: "1", tone: "muted" }).children(todo.assignee ?? "Unassigned")
                    )
                )
              )
          )
        ),
        Match.value(model.error).pipe(
          Match.when("", () => null),
          Match.orElse((error) => Text(h.p, { size: "1", tone: "danger" }).children(error))
        )
      )
    )
  )
)
