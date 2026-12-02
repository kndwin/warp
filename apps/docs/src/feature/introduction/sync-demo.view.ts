import type * as View from "@effect/ui/View"
import { Match } from "effect"
import { Button } from "../../platform/ui/button.ts"
import { CodeBlock } from "../../platform/ui/code-block.ts"
import { HStack, VStack } from "../../platform/ui/stack.ts"
import { Text } from "../../platform/ui/text.ts"
import * as Tokens from "../../platform/ui/tokens.ts"
import type { SyncDemoDef } from "./sync-demo.component.ts"
import { getFilteredRows, getOtherProject, getShapeRows } from "./sync-demo.pure.ts"
import type {
  ActionSchema,
  ClientIdSchema,
  FilterSchema,
  IssueSchema,
  LogEntrySchema,
  ProjectSchema,
  VerdictSchema
} from "./sync-demo.schema.ts"
import { SyncDemoMessageSchema } from "./sync-demo.schema.ts"

const flag = (on: boolean) =>
  Match.value(on).pipe(
    Match.when(true, () => ""),
    Match.orElse(() => undefined)
  )

const when = (on: boolean, style: string) =>
  Match.value(on).pipe(
    Match.when(true, () => style),
    Match.orElse(() => "")
  )

const verdictColor = (verdict: typeof VerdictSchema.Type) =>
  Match.value(verdict).pipe(
    Match.when("insert", () => Tokens.Green({ value: 11 })),
    Match.when("update", () => Tokens.Blue({ value: 11 })),
    Match.when("delete", () => Tokens.Rose({ value: 11 })),
    Match.orElse(() => Tokens.Gray({ value: 9 }))
  )

const actionText = (entry: typeof LogEntrySchema.Type) =>
  Match.value(entry.action).pipe(
    Match.when("add", () => `insert #${entry.issueId}`),
    Match.when("close", () => `update #${entry.issueId}.closed`),
    Match.when("move", () => `update #${entry.issueId}.projectId`),
    Match.orElse(() => `delete #${entry.issueId}`)
  )

const rowKey = (id: string, changed: string | undefined, seq: number) =>
  Match.value(id === changed).pipe(
    Match.when(true, () => `${id}-${seq}`),
    Match.orElse(() => id)
  )

const change = (action: typeof ActionSchema.Type, id: string, projectId: typeof ProjectSchema.Type) =>
  SyncDemoMessageSchema.PressedChange({ change: { action, id, projectId } })

const line = Tokens.Gray({ value: 5 })

const list = "list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column;"

const plain = "all: unset; cursor: pointer; box-sizing: border-box;"

const label = `font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: ${Tokens.Gray(
  { value: 10 }
)};`

const filters: ReadonlyArray<typeof FilterSchema.Type> = ["all", "open", "closed"]

const filterLabel = (filter: typeof FilterSchema.Type) =>
  Match.value(filter).pipe(
    Match.when("all", () => "All"),
    Match.when("open", () => "Open"),
    Match.orElse(() => "Closed")
  )

export const view = (def: typeof SyncDemoDef) =>
  def.view((h, model) => {
    const changed = model.log[0]?.issueId
    const seq = model.log[0]?.seq ?? 0

    const Checkbox = (row: typeof IssueSchema.Type) =>
      h.button
        .attr(
          "style",
          `${plain} flex: none; width: 18px; height: 18px; border-radius: 5px; display: grid; place-items: center; font-size: 12px; line-height: 1; ${Match.value(
            row.closed
          ).pipe(
            Match.when(
              true,
              () => `background: ${Tokens.Amber({ value: 9 })}; color: ${Tokens.Amber({ value: "contrast" })};`
            ),
            Match.orElse(() => `border: 1.5px solid ${Tokens.Gray({ value: 8 })};`)
          )}`
        )
        .attr("role", "checkbox")
        .attr("aria-checked", String(row.closed))
        .attr("aria-label", row.title)
        .on("click", () => change("close", row.id, row.projectId))
        .children(
          Match.value(row.closed).pipe(
            Match.when(true, () => "✓"),
            Match.orElse(() => "")
          )
        )

    const ClientRow = (row: typeof IssueSchema.Type) =>
      HStack(h.li, { gap: "3", align: "center" })
        .key(rowKey(row.id, changed, seq))
        .attr("data-flash", flag(row.id === changed))
        .attr("style", "padding: 9px 10px; border-radius: 8px;")
        .children(
          Checkbox(row),
          Text(h.span, { size: "3" })
            .attr(
              "style",
              `flex: 1; min-width: 0; ${when(row.closed, `text-decoration: line-through; color: ${Tokens.Gray({ value: 9 })};`)}`
            )
            .children(row.title),
          h.button
            .attr(
              "style",
              `${plain} padding: 2px 6px; border-radius: 4px; font-size: 12px; color: ${Tokens.Gray({ value: 10 })};`
            )
            .attr("title", `Move to ${getOtherProject({ projectId: row.projectId })}`)
            .on("click", () => change("move", row.id, row.projectId))
            .children(`→ ${getOtherProject({ projectId: row.projectId })}`)
        )

    const Chip = (on: boolean, text: string, message: typeof SyncDemoMessageSchema.Type) =>
      h.button
        .attr(
          "style",
          `${plain} padding: 3px 9px; border-radius: 999px; font-family: var(--font-mono); font-size: 12px; border: 1px solid ${Match.value(
            on
          ).pipe(
            Match.when(
              true,
              () =>
                `${Tokens.Gray({ value: 12 })}; background: ${Tokens.Gray({ value: 12 })}; color: ${Tokens.Gray({ value: 1 })};`
            ),
            Match.orElse(() => `${line}; color: ${Tokens.Gray({ value: 11 })};`)
          )}`
        )
        .attr("aria-pressed", String(on))
        .on("click", () => message)
        .children(text)

    const Client = (client: typeof ClientIdSchema.Type, name: string) => {
      const view = model.clients[client]
      const shaped = getShapeRows({ rows: model.rows, projectId: view.projectId })
      const shown = getFilteredRows({ rows: shaped, filter: view.filter })
      const left = getFilteredRows({ rows: shaped, filter: "open" }).length
      const Project = (projectId: typeof ProjectSchema.Type) =>
        Chip(projectId === view.projectId, `"${projectId}"`, SyncDemoMessageSchema.PickedProject({ client, projectId }))
      const Filter = (filter: typeof FilterSchema.Type) =>
        h.button
          .attr(
            "style",
            `${plain} padding: 10px 0 12px; font-size: 14px; border-top: 2px solid ${Match.value(
              filter === view.filter
            ).pipe(
              Match.when(true, () => `${Tokens.Amber({ value: 9 })}; color: ${Tokens.Gray({ value: 12 })};`),
              Match.orElse(() => `transparent; color: ${Tokens.Gray({ value: 10 })};`)
            )}`
          )
          .on("click", () => SyncDemoMessageSchema.PickedFilter({ client, filter }))
          .children(filterLabel(filter))
      return VStack(h.div, { gap: "3" })
        .class("warp-sync-demo-client warp-sync-demo-pane")
        .attr("style", "padding: 20px; min-width: 0; box-sizing: border-box;")
        .children(
          h.span.attr("style", label).children(name),
          VStack(h.div, { gap: "0" })
            .attr(
              "style",
              `border-radius: 14px; background: ${Tokens.Gray({ value: 2 })}; border: 1px solid ${line}; overflow: hidden; flex: 1; min-height: 0;`
            )
            .children(
              VStack(h.div, { gap: "3" })
                .attr("style", `padding: 18px 20px 14px; border-bottom: 1px solid ${line};`)
                .children(
                  HStack(h.div, { justify: "between", align: "baseline" }).children(
                    Text(h.span, { size: "5", mono: true }).children("issues"),
                    Text(h.span, { size: "2", tone: "muted" }).children(`${left} open`)
                  ),
                  HStack(h.div, { gap: "2", align: "center", wrap: true }).children(
                    h.span.attr("style", label).children("shape"),
                    Project("sync"),
                    Project("docs")
                  )
                ),
              VStack(h.div, { gap: "1" })
                .attr("style", "padding: 12px; flex: 1; min-height: 0; overflow-y: auto;")
                .children(
                  h.button
                    .attr(
                      "style",
                      `${plain} display: flex; align-items: center; gap: 12px; padding: 9px 10px; border-radius: 8px; background: ${Tokens.Gray(
                        { value: 3 }
                      )}; color: ${Tokens.Gray({ value: 9 })}; font-size: 15px;`
                    )
                    .on("click", () => change("add", "", view.projectId))
                    .children(
                      h.span
                        .attr(
                          "style",
                          `width: 18px; height: 18px; border-radius: 5px; border: 1.5px dashed ${Tokens.Gray({ value: 8 })}; box-sizing: border-box;`
                        )
                        .children(),
                      "New issue"
                    ),
                  Match.value(shown.length).pipe(
                    Match.when(0, () =>
                      Text(h.p, { size: "2", tone: "muted" }).attr("style", "padding: 10px;").children("Nothing here.")
                    ),
                    Match.orElse(() => h.ul.attr("style", list).children(...shown.map(ClientRow)))
                  )
                ),
              HStack(h.div, { gap: "4" })
                .attr("style", `padding: 0 20px; border-top: 1px solid ${line};`)
                .children(...filters.map(Filter))
            )
        )
    }

    const ServerRow = (row: typeof IssueSchema.Type) =>
      HStack(h.li, { gap: "3", align: "center" })
        .key(rowKey(row.id, changed, seq))
        .attr("data-flash", flag(row.id === changed))
        .attr("style", "padding: 3px 6px; border-radius: 4px; white-space: nowrap;")
        .children(
          h.span.attr("style", `color: ${Tokens.Gray({ value: 9 })}; width: 3ch;`).children(`#${row.id}`),
          h.span.attr("style", "width: 5ch;").children(row.projectId),
          h.span.attr("style", "width: 6ch;").children(
            Match.value(row.closed).pipe(
              Match.when(true, () => "closed"),
              Match.orElse(() => "open")
            )
          ),
          h.span.attr("style", "flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis;").children(row.title),
          h.button
            .attr("style", `${plain} padding: 0 6px; color: ${Tokens.Gray({ value: 10 })};`)
            .attr("title", "Delete")
            .attr("aria-label", `Delete ${row.title}`)
            .on("click", () => change("remove", row.id, row.projectId))
            .children("×")
        )

    const Verdict = (name: string, verdict: typeof VerdictSchema.Type) =>
      h.span.attr("style", `color: ${verdictColor(verdict)}; width: 11ch;`).children(
        `${name} ${Match.value(verdict).pipe(
          Match.when("skip", () => "skipped"),
          Match.orElse(() => verdict)
        )}`
      )

    const LogRow = (entry: typeof LogEntrySchema.Type) =>
      HStack(h.li, { gap: "3", align: "center" })
        .key(`log-${entry.seq}`)
        .attr("data-flash", flag(entry.seq === seq))
        .attr("style", "padding: 3px 6px; border-radius: 4px; white-space: nowrap;")
        .children(
          h.span
            .attr("style", "flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis;")
            .children(actionText(entry)),
          Verdict("A", entry.a),
          Verdict("B", entry.b)
        )

    const Strip = (title: string, detail: string, body: View.Input<typeof SyncDemoMessageSchema.Type, never>) =>
      VStack(h.div, { gap: "2" })
        .attr("style", "padding: 14px 20px; min-width: 0; height: 220px; box-sizing: border-box;")
        .children(
          HStack(h.div, { gap: "2", align: "baseline", justify: "between" }).children(
            h.span.attr("style", label).children(title),
            Text(h.span, { size: "1", tone: "muted", mono: true }).children(detail)
          ),
          body
        )

    const mono = "font-family: var(--font-mono); font-size: 12px;"

    return VStack(h.section, { gap: "4" }).children(
      HStack(h.div, { gap: "3", justify: "between", align: "end", wrap: true }).children(
        VStack(h.div, { gap: "1" }).children(
          Text(h.h2, { size: "5", weight: "semibold" }).children("How it syncs"),
          Text(h.p, { size: "2", tone: "muted" }).children(
            "Two clients, one issues table. Each subscribes to a shape, and only the rows in its shape reach it. Close, add or move an issue in either one."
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
      h.div
        .class("warp-sync-demo")
        .attr(
          "style",
          `border: 1px solid ${line}; border-radius: 14px; overflow: hidden; background: ${Tokens.Gray({ value: 1 })};`
        )
        .children(
          h.div.class("warp-sync-demo-top").children(
            h.div
              .class("warp-sync-demo-pane")
              .attr("style", "min-width: 0; padding: 12px; box-sizing: border-box;")
              .children(
                CodeBlock(h, {
                  key: "sync-demo-code",
                  code: h.props.files[0]?.code ?? "",
                  files: h.props.files,
                  language: h.props.files[0]?.language ?? "ts",
                  class: "warp-sync-demo-code"
                })
              ),
            Client("a", "Client A"),
            Client("b", "Client B")
          ),
          h.div
            .class("warp-sync-demo-strip")
            .attr("style", `border-top: 1px solid ${line}; background: ${Tokens.Gray({ value: 2 })};`)
            .children(
              Strip(
                `server · issues`,
                `${h.props.database} · ${model.rows.length} rows`,
                h.ul
                  .attr("style", `${list} ${mono} flex: 1; min-height: 0; overflow-y: auto;`)
                  .children(...model.rows.map(ServerRow))
              ),
              Strip(
                "change feed",
                "each change, matched against each client's shape",
                Match.value(model.log.length).pipe(
                  Match.when(0, () =>
                    Text(h.p, { size: "1", tone: "muted", mono: true }).children("Waiting for a change…")
                  ),
                  Match.orElse(() =>
                    h.ul
                      .attr("style", `${list} ${mono} flex: 1; min-height: 0; overflow-y: auto;`)
                      .children(...model.log.map(LogRow))
                  )
                )
              )
            )
        )
    )
  })
