import type { Html } from "@effect/ui/html"

const rowsPath = "M4 7C11 7 11 12.5 16 12.5S21 7 28 7M4 25C11 25 11 19.5 16 19.5S21 25 28 25"
const shapePath = "M4 16H28"

export const Logo = <Msg>(h: Html.H<Msg>, size: number) =>
  h.svg
    .attr("viewBox", "0 0 32 32")
    .attr("width", String(size))
    .attr("height", String(size))
    .attr("fill", "none")
    .attr("stroke-width", "3.2")
    .attr("stroke-linecap", "round")
    .attr("aria-hidden", "true")
    .children(
      h.path.attr("d", rowsPath).attr("stroke", "var(--gray-9)"),
      h.path.attr("d", shapePath).attr("stroke", "var(--gray-12)")
    )
