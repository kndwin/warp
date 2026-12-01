import type { Html } from "@effect/ui/html"
import { effectMark, mysqlMark, postgresMark, sqliteMark } from "./brand.constant.ts"

const Mark = <Msg>(h: Html.H<Msg>, viewBox: string, size: number) =>
  h.svg
    .attr("viewBox", viewBox)
    .attr("width", String(size))
    .attr("height", String(size))
    .attr("aria-hidden", "true")
    .attr("style", "flex: none; vertical-align: -0.15em; margin-inline-end: 0.4em;")

const Filled = <Msg>(h: Html.H<Msg>, viewBox: string, d: string, size: number) =>
  Mark(h, viewBox, size).attr("fill", "currentColor").children(h.path.attr("d", d))

export const EffectMark = <Msg>(h: Html.H<Msg>, size = 16) => Filled(h, "0 0 996 1000", effectMark, size)

export const ReactMark = <Msg>(h: Html.H<Msg>, size = 16) =>
  Mark(h, "-11.5 -10.23 23 20.46", size).children(
    h.circle.attr("r", "2.05").attr("fill", "currentColor"),
    h.g
      .attr("stroke", "currentColor")
      .attr("stroke-width", "1")
      .attr("fill", "none")
      .children(
        h.ellipse.attr("rx", "11").attr("ry", "4.2"),
        h.ellipse.attr("rx", "11").attr("ry", "4.2").attr("transform", "rotate(60)"),
        h.ellipse.attr("rx", "11").attr("ry", "4.2").attr("transform", "rotate(120)")
      )
  )

export const SqliteMark = <Msg>(h: Html.H<Msg>, size = 16) => Filled(h, "0 0 24 24", sqliteMark, size)

export const PostgresMark = <Msg>(h: Html.H<Msg>, size = 16) => Filled(h, "0 0 24 24", postgresMark, size)

export const MysqlMark = <Msg>(h: Html.H<Msg>, size = 16) => Filled(h, "0 0 24 24", mysqlMark, size)
