import { Match } from "effect"
import { Button } from "../../platform/ui/button.ts"
import { Checkbox } from "../../platform/ui/checkbox.ts"
import { Input } from "../../platform/ui/input.ts"
import { Layout, LayoutContent, LayoutHeader } from "../../platform/ui/layout.ts"
import { Separator } from "../../platform/ui/separator.ts"
import { HStack, VStack } from "../../platform/ui/stack.ts"
import { Text } from "../../platform/ui/text.ts"
import type { IssueBoardDef } from "./issue-board.component.ts"
import { type IssueBoardModelSchema, IssueBoardMessageSchema as Msg } from "./issue-board.schema.ts"

const getStatusLabel = (model: typeof IssueBoardModelSchema.Type) =>
  Match.value(model.status).pipe(
    Match.when("loading", () => "Syncing…"),
    Match.when("cached", () => "Offline · saved on this device"),
    Match.when("error", () => "Offline, retrying"),
    Match.when("ready", () => `${model.rows.filter((issue) => !issue.closed).length} open`),
    Match.exhaustive
  )

export const view = (def: typeof IssueBoardDef) =>
  def.view((h, model) =>
    Layout(h.div).children(
      LayoutHeader(h.header).children(
        HStack(h.div, { justify: "between", align: "center", gap: "2" }).children(
          Text(h.h1, { size: "5", weight: "semibold" }).children(`Issues · ${model.project}`),
          Text(h.span, { size: "1", tone: "muted" }).children(getStatusLabel(model))
        )
      ),
      LayoutContent(h.main).children(
        VStack(h.div, { gap: "3" }).children(
          HStack(h.form, { gap: "2", align: "end" })
            .on("submit", () => Msg.PressedAdd())
            .children(
              Input(h, {
                label: "New issue",
                placeholder: "What's wrong?",
                value: model.draft,
                onUpdate: ({ value }) => Msg.ChangedDraft({ value })
              }),
              Button(h, { tone: "primary", onPress: Msg.PressedAdd(), children: "Add" })
            ),
          Separator(h),
          Match.value(model.rows.length).pipe(
            Match.when(0, () => Text(h.p, { size: "2", tone: "muted" }).children("No issues.")),
            Match.orElse(() =>
              VStack(h.div, { gap: "2" })
                .attr("role", "list")
                .attr("aria-label", "Issues")
                .children(
                  ...model.rows.map((issue) =>
                    HStack(h.div, { gap: "2", align: "center", justify: "between" })
                      .key(issue.id)
                      .attr("role", "listitem")
                      .children(
                        Checkbox(h, {
                          key: issue.id,
                          checked: issue.closed,
                          label: issue.title,
                          onToggle: ({ checked }) => Msg.Toggled({ id: issue.id, closed: checked })
                        }),
                        HStack(h.div, { gap: "2", align: "center" }).children(
                          Text(h.span, { size: "1", tone: "muted" }).children(issue.assignee ?? "Unassigned"),
                          Button(h, {
                            tone: "ghost",
                            size: "1",
                            onPress: Msg.PressedMove({ id: issue.id }),
                            children: "Move to Docs"
                          })
                        )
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
