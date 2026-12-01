import { assert, describe, it } from "@effect/vitest"
import {
  getLlmsIndex,
  getMarkdownFiles,
  getMarkdownPath,
  getPageMarkdown,
  getRouteTitle,
  getShellFiles
} from "./markdown.pure.ts"
import { AppRoute } from "../app/app.route.ts"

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

describe("getRouteTitle", () => {
  it("names the site on the introduction, the page elsewhere, and the 404", () => {
    // Arrange
    const routes = [
      AppRoute.Introduction({ search: {} }),
      AppRoute.Reylo({ search: {} }),
      AppRoute.NotFound({ params: { "*": "x" }, search: {} })
    ]
    // Act
    const titles = routes.map((route) => getRouteTitle({ route }))
    // Assert
    assert.deepStrictEqual(titles, ["warp · an Effect-native sync engine", "reylo · warp", "Not found · warp"])
  })
})

describe("getShellFiles", () => {
  it("writes a sitemap, and a shell per page with its own title, description and canonical address", () => {
    // Arrange
    const shell =
      '<title>warp · an Effect-native sync engine</title><meta name="description" content="An Effect-native sync engine: describe the data a screen needs once, as a shape, serve it from Postgres, MySQL or SQLite, and read it from a live collection on the device." /><meta property="og:title" content="warp · an Effect-native sync engine" />'
    // Act
    const files = getShellFiles({ search: {}, shell })
    const reylo = files.find((file) => file.path === "/integrations/reylo.html")
    // Assert
    assert.deepStrictEqual(
      files.slice(0, 4).map((file) => file.path),
      ["/sitemap.xml", "/404.html", "/_redirects", "/index.html"]
    )
    assert.include(files[0]?.content, "<loc>https://warp.kndwin.dev/integrations/reylo</loc>")
    assert.include(reylo?.content, '<link rel="canonical" href="https://warp.kndwin.dev/integrations/reylo" />')
    assert.include(reylo?.content, '<meta property="og:title" content="reylo · warp" />')
    assert.notInclude(reylo?.content, "describe the data a screen needs once")
  })
})

describe("the 404 page and redirects", () => {
  it("writes a 404 page that search engines skip, and a 301 from each old address to a page that exists", () => {
    // Arrange
    const shell =
      '<title>warp · an Effect-native sync engine</title><meta property="og:title" content="warp · an Effect-native sync engine" />'
    // Act
    const files = getShellFiles({ search: {}, shell })
    const targets = files[2]!.content
      .trim()
      .split("\n")
      .map((line) => `${line.split(" ")[1]}.html`)
    // Assert
    assert.include(files[1]?.content, '<title>Not found · warp</title>\n    <meta name="robots" content="noindex" />')
    assert.include(files[2]?.content, "/servers/reylo /integrations/reylo 301\n")
    assert.deepStrictEqual(
      targets.filter((target) => !files.some((file) => file.path === target)),
      []
    )
  })
})
