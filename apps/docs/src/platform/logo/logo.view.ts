import type { Html } from "@effect/ui/html"

const weftPath = "M4.5 12.5H27.5M4.5 19.5H27.5"
const warpPath = "M8.5 4.5V23.25a3.75 3.75 0 0 0 7.5 0V8.75a3.75 3.75 0 0 1 7.5 0V27.5"

const weftCuts: ReadonlyArray<readonly [number, number, number, number]> = [
  [5.5, 10.4, 6, 4.2],
  [13, 17.4, 6, 4.2],
  [20.5, 10.4, 6, 4.2]
]

const warpCuts: ReadonlyArray<readonly [number, number, number, number]> = [
  [6.4, 16.5, 4.2, 6],
  [13.9, 9.5, 4.2, 6],
  [21.4, 16.5, 4.2, 6]
]

const LogoMask = <Msg>(h: Html.H<Msg>, id: string, cuts: ReadonlyArray<readonly [number, number, number, number]>) =>
  h.mask
    .attr("id", id)
    .attr("maskUnits", "userSpaceOnUse")
    .attr("x", "0")
    .attr("y", "0")
    .attr("width", "32")
    .attr("height", "32")
    .children(
      h.rect.attr("width", "32").attr("height", "32").attr("fill", "#fff"),
      ...cuts.map(([x, y, width, height]) =>
        h.rect
          .attr("x", String(x))
          .attr("y", String(y))
          .attr("width", String(width))
          .attr("height", String(height))
          .attr("fill", "#000")
      )
    )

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
      LogoMask(h, `warp-logo-weft-${size}`, weftCuts),
      LogoMask(h, `warp-logo-warp-${size}`, warpCuts),
      h.path.attr("d", weftPath).attr("stroke", "var(--gray-9)").attr("mask", `url(#warp-logo-weft-${size})`),
      h.path.attr("d", warpPath).attr("stroke", "var(--gray-12)").attr("mask", `url(#warp-logo-warp-${size})`)
    )
