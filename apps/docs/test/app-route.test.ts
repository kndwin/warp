import { assert, describe, it } from "@effect/vitest"
import { Option } from "effect"
import { AppRoute } from "../src/platform/app/app.route.ts"

describe("AppRoute", () => {
  it("puts every page but the introduction under its area", () => {
    // Arrange
    const routes = [
      AppRoute.Introduction({ search: {} }),
      AppRoute.GetStarted({ search: {} }),
      AppRoute.Reylo({ search: {} }),
      AppRoute.DesignNotes({ search: { mode: "dark" } })
    ]
    // Act
    const hrefs = routes.map((route) => AppRoute.print(route))
    // Assert
    assert.deepStrictEqual(hrefs, [
      "/",
      "/guide/get-started",
      "/integrations/reylo",
      "/reference/design-notes?mode=dark"
    ])
  })

  it("sends the old addresses to their new pages, keeping the mode", () => {
    // Arrange
    const urls = ["/get-started?mode=dark", "/clients/react", "/servers/effect-qb?mode=nope", "/design-notes"]
    // Act
    const hrefs = urls.map((url) => Option.getOrUndefined(Option.map(AppRoute.parse(url), AppRoute.print)))
    // Assert
    assert.deepStrictEqual(hrefs, [
      "/guide/get-started?mode=dark",
      "/integrations/react",
      "/integrations/effect-qb",
      "/reference/design-notes"
    ])
  })
})
