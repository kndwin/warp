import { assert, describe, it } from "@effect/vitest"
import { getLlmsIndex, getMarkdownFiles, getMarkdownPath, getPageMarkdown } from "./app.pure.ts"
import { AppRoute } from "./app.route.ts"

describe("getMarkdownPath", () => {
  it("adds .md to the page's address, without the search, and calls the introduction index.md", () => {
    // Arrange
    const routes = [AppRoute.Introduction({ search: {} }), AppRoute.Reylo({ search: { mode: "dark" } })]
    // Act
    const paths = routes.map((route) => getMarkdownPath({ route }))
    // Assert
    assert.deepStrictEqual(paths, ["/index.md", "/integrations/reylo.md"])
  })
})

describe("getPageMarkdown", () => {
  it("writes the page's Markdown, and nothing for the 404", () => {
    // Arrange
    const routes = [AppRoute.Shapes({ search: {} }), AppRoute.NotFound({ params: { "*": "x" }, search: {} })]
    // Act
    const markdown = routes.map((route) => getPageMarkdown({ route }))
    // Assert
    assert.isTrue(markdown[0]?.startsWith("# Shapes\n\n"))
    assert.strictEqual(markdown[1], undefined)
  })
})

describe("getLlmsIndex", () => {
  it("lists each page under its section, linking to its Markdown", () => {
    // Arrange
    const heading = "## Start\n- [Introduction](https://warp.kndwin.dev/index.md): "
    // Act
    const index = getLlmsIndex({ search: {} })
    // Assert
    assert.isTrue(index.startsWith("# Warp\n\n> "))
    assert.include(index, heading)
    assert.include(index, "- [reylo](https://warp.kndwin.dev/integrations/reylo.md): ")
  })
})

describe("getMarkdownFiles", () => {
  it("writes llms.txt, llms-full.txt and one file per page", () => {
    // Arrange
    const expected = ["/llms.txt", "/llms-full.txt", "/index.md", "/guide/get-started.md"]
    // Act
    const paths = getMarkdownFiles({ search: {} }).map((file) => file.path)
    // Assert
    assert.deepStrictEqual(paths.slice(0, 4), expected)
    assert.strictEqual(paths.length, 20)
  })
})
