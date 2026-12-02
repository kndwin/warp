import type * as View from "@effect/ui/View"
import { Match } from "effect"
import { Button } from "../../platform/ui/button.ts"
import { Grid } from "../../platform/ui/grid.ts"
import { Section } from "../../platform/ui/section.ts"
import { HStack, VStack } from "../../platform/ui/stack.ts"
import { Text } from "../../platform/ui/text.ts"
import * as Tokens from "../../platform/ui/tokens.ts"
import type { SyncDemoDef } from "./sync-demo.component.ts"
import { getOpenRows, getOtherProject, getShapeRows } from "./sync-demo.pure.ts"
import type { IssueSchema, LogEntrySchema, ProjectSchema, VerdictSchema } from "./sync-demo.schema.ts"
import { SyncDemoMessageSchema } from "./sync-demo.schema.ts"

const flag = (on: boolean) =>
  Match.value(on).pipe(
    Match.when(true, () => ""),
    Match.orElse(() => undefined)
  )

const verdictColor = (verdict: typeof VerdictSchema.Type) =>
  Match.value(verdict).pipe(
    Match.when("insert", () => Tokens.Green({ value: 11 })),
    Match.when("update", () => Tokens.Blue({ value: 11 })),
    Match.when("delete", () => Tokens.Rose({ value: 11 })),
    Match.orElse(() => Tokens.Gray({ value: 9 }))
  )

const verdictText = (verdict: typeof VerdictSchema.Type) =>
  Match.value(verdict).pipe(
    Match.when("insert", () => "→ insert"),
    Match.when("update", () => "→ update"),
    Match.when("delete", () => "→ delete"),
    Match.orElse(() => "skipped")
  )

const actionText = (entry: typeof LogEntrySchema.Type) =>
  Match.value(entry.action).pipe(
    Match.when("add", () => `insert #${entry.issueId}`),
    Match.when("close", () => `update #${entry.issueId} closed`),
    Match.when("move", () => `update #${entry.issueId} project`),
    Match.orElse(() => `delete #${entry.issueId}`)
  )

const rowKey = (id: string, changed: string | undefined, seq: number) =>
  Match.value(id === changed).pipe(
    Match.when(true, () => `${id}-${seq}`),
    Match.orElse(() => id)
  )

const change = (action: "add" | "close" | "move" | "remove", id: string, projectId: typeof ProjectSchema.Type) =>
  SyncDemoMessageSchema.PressedChange({ change: { action, id, projectId } })

const list = "list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column;"

const cell = "padding: 5px 4px; border-radius: 4px; border-bottom: 1px solid " + Tokens.Gray({ value: 4 }) + ";"

const iconButton =
  "all: unset; cursor: pointer; padding: 0 5px; border-radius: 4px; color: " + Tokens.Gray({ value: 11 }) + ";"

export const view = (def: typeof SyncDemoDef) =>
  def.view((h, model) => {
    const changed = model.log[0]?.issueId
    const seq = model.log[0]?.seq ?? 0
    const shaped = getShapeRows({ rows: model.rows, projectId: model.projectId })
    const open = getOpenRows({ rows: shaped })

    const Panel = (
      step: string,
      title: string,
      subtitle: string,
      ...body: ReadonlyArray<View.Input<typeof SyncDemoMessageSchema.Type, never>>
    ) =>
      Section(h.div, { surface: "card", pad: "0" }).children(
        VStack(h.header, { gap: "1" })
          .attr("style", `padding: 12px 14px; border-bottom: 1px solid ${Tokens.Gray({ value: 5 })};`)
          .children(
            Text(h.span, { size: "1", tone: "muted", mono: true }).children(step),
            Text(h.h3, { size: "3", weight: "semibold" }).children(title),
            Text(h.span, { size: "1", tone: "muted", mono: true }).children(subtitle)
          ),
        VStack(h.div, { gap: "3" })
          .attr("style", "padding: 12px 14px; flex: 1;")
          .children(...body)
      )

    const ServerRow = (row: typeof IssueSchema.Type) =>
      HStack(h.li, { gap: "2", align: "center" })
        .key(rowKey(row.id, changed, seq))
        .attr("data-flash", flag(row.id === changed))
        .attr(
          "style",
          `${cell} ${Match.value(row.projectId === model.projectId).pipe(
            Match.when(true, () => ""),
            Match.orElse(() => "opacity: 0.5;")
          )}`
        )
        .children(
          h.span.attr("style", `color: ${Tokens.Gray({ value: 10 })};`).children(`#${row.id}`),
          h.span.attr("style", "width: 4ch;").children(row.projectId),
          h.span
            .attr(
              "style",
              `flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; ${Match.value(
                row.closed
              ).pipe(
                Match.when(true, () => "text-decoration: line-through;"),
                Match.orElse(() => "")
              )}`
            )
            .attr("title", row.title)
            .children(row.title),
          h.span.attr("style", "white-space: nowrap;").children(
            h.button
              .attr("style", iconButton)
              .attr("title", "Toggle closed")
              .on("click", () => change("close", row.id, row.projectId))
              .children("✓"),
            h.button
              .attr("style", iconButton)
              .attr("title", `Move to ${getOtherProject({ projectId: row.projectId })}`)
              .on("click", () => change("move", row.id, row.projectId))
              .children("⇄"),
            h.button
              .attr("style", iconButton)
              .attr("title", "Delete")
              .on("click", () => change("remove", row.id, row.projectId))
              .children("×")
          )
        )

    const LogRow = (entry: typeof LogEntrySchema.Type) =>
      HStack(h.li, { gap: "2", justify: "between" })
        .key(`log-${entry.seq}`)
        .attr("data-flash", flag(entry.seq === seq))
        .attr("style", "padding: 4px 6px; border-radius: 4px;")
        .children(
          Text(h.span, { size: "1", mono: true }).children(actionText(entry)),
          Text(h.span, { size: "1", mono: true })
            .attr("style", `color: ${verdictColor(entry.verdict)};`)
            .children(verdictText(entry.verdict))
        )

    const ProjectButton = (projectId: typeof ProjectSchema.Type) =>
      Button(h, {
        size: "1",
        tone: Match.value(projectId === model.projectId).pipe(
          Match.when(true, () => "primary" as const),
          Match.orElse(() => "neutral" as const)
        ),
        pressed: projectId === model.projectId,
        onPress: SyncDemoMessageSchema.PickedProject({ projectId }),
        children: `"${projectId}"`
      })

    const ClientRow = (row: typeof IssueSchema.Type) =>
      HStack(h.li, { gap: "2", align: "center" })
        .key(rowKey(row.id, changed, seq))
        .attr("data-flash", flag(row.id === changed))
        .attr("style", `padding: 8px 10px; border: 1px solid ${Tokens.Gray({ value: 5 })}; border-radius: 6px;`)
        .children(
          h.button
            .attr(
              "style",
              `all: unset; cursor: pointer; width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid ${Tokens.Gray({ value: 8 })};`
            )
            .attr("title", "Close it from the client")
            .attr("aria-label", `Close ${row.title}`)
            .on("click", () => change("close", row.id, row.projectId)),
          Text(h.span, { size: "2" }).children(row.title)
        )

    return VStack(h.section, { gap: "3" }).children(
      HStack(h.div, { gap: "3", justify: "between", align: "center", wrap: true }).children(
        VStack(h.div, { gap: "1" }).children(
          Text(h.h2, { size: "5", weight: "semibold" }).children("How it syncs"),
          Text(h.p, { size: "2", tone: "muted" }).children(
            "Change a row on the server. The shape decides which clients hear about it, and their views follow."
          )
        ),
        Button(h, {
          size: "1",
          tone: "neutral",
          onPress: SyncDemoMessageSchema.PressedPlay(),
          children: Match.value(model.playing).pipe(
            Match.when(true, () => "Pause"),
            Match.orElse(() => "Play")
          )
        })
      ),
      Grid(h.div, { columns: "3", gap: "3", stack: true }).children(
        Panel(
          "1 · server",
          "issues table",
          h.props.database,
          h.ul
            .attr("style", `${list} font-size: 12px; font-family: var(--font-mono);`)
            .children(...model.rows.map(ServerRow)),
          HStack(h.div, { gap: "2", wrap: true }).children(
            Button(h, { size: "1", tone: "neutral", onPress: change("add", "", "sync"), children: "+ sync issue" }),
            Button(h, { size: "1", tone: "neutral", onPress: change("add", "", "docs"), children: "+ docs issue" })
          )
        ),
        Panel(
          "2 · shape",
          "IssueShape",
          "params: { projectId }",
          HStack(h.div, { gap: "2", align: "center", wrap: true }).children(
            Text(h.span, { size: "1", mono: true, tone: "muted" }).children("projectId"),
            ProjectButton("sync"),
            ProjectButton("docs")
          ),
          Text(h.p, { size: "1", mono: true })
            .attr("style", `padding: 8px 10px; border-radius: 6px; background: ${Tokens.Gray({ value: 3 })};`)
            .children(`where projectId = "${model.projectId}"`),
          Match.value(model.log.length).pipe(
            Match.when(0, () => Text(h.p, { size: "1", tone: "muted" }).children("Waiting for the change feed…")),
            Match.orElse(() => h.ul.attr("style", list).children(...model.log.map(LogRow)))
          )
        ),
        Panel(
          "3 · client",
          "Open issues",
          `${shaped.length} synced · ${shaped.length - open.length} closed hidden`,
          Match.value(open.length).pipe(
            Match.when(0, () => Text(h.p, { size: "2", tone: "muted" }).children("Nothing open.")),
            Match.orElse(() => h.ul.attr("style", `${list} gap: 6px;`).children(...open.map(ClientRow)))
          )
        )
      )
    )
  })
