import { Match } from "effect"
import { changeFeedsPage } from "../../feature/change-feeds/change-feeds.constant.ts"
import { clientApiPage } from "../../feature/client-api/client-api.constant.ts"
import { collectionsPage } from "../../feature/collections/collections.constant.ts"
import { designNotesPage } from "../../feature/design-notes/design-notes.constant.ts"
import { effectQbPage } from "../../feature/effect-qb/effect-qb.constant.ts"
import { effectUiPage } from "../../feature/effect-ui/effect-ui.constant.ts"
import { examplesPage } from "../../feature/examples/examples.constant.ts"
import { getStartedPage } from "../../feature/get-started/get-started.constant.ts"
import { glossaryPage } from "../../feature/glossary/glossary.constant.ts"
import { introductionPage } from "../../feature/introduction/introduction.constant.ts"
import { reactPage } from "../../feature/react/react.constant.ts"
import { reyloPage } from "../../feature/reylo/reylo.constant.ts"
import { schemaApiPage } from "../../feature/schema-api/schema-api.constant.ts"
import { serverApiPage } from "../../feature/server-api/server-api.constant.ts"
import { serverQbApiPage } from "../../feature/server-qb-api/server-qb-api.constant.ts"
import { serverReyloApiPage } from "../../feature/server-reylo-api/server-reylo-api.constant.ts"
import { shapesPage } from "../../feature/shapes/shapes.constant.ts"
import { sqlClientPage } from "../../feature/sql-client/sql-client.constant.ts"
import { mapPageToMarkdown } from "../content/content.pure.map.ts"
import { notFoundDescription, notFoundTitle, redirects, siteDescription, siteTitle, siteUrl } from "./app.constant.ts"
import { AppRoute } from "./app.route.ts"
import type {
  GetMarkdownPathInputSchema,
  GetNotFoundShellInputSchema,
  GetPagesInputSchema,
  GetRedirectsFileInputSchema,
  GetShellFilesInputSchema
} from "./app.schema.ts"

export const getPages = ({ search }: typeof GetPagesInputSchema.Type) => {
  return [
    {
      area: "Guide",
      group: "Start",
      tag: "Introduction",
      title: "Introduction",
      route: AppRoute.Introduction({ search }),
      content: introductionPage
    },
    {
      area: "Guide",
      group: "Start",
      tag: "GetStarted",
      title: "Get started",
      route: AppRoute.GetStarted({ search }),
      content: getStartedPage
    },
    {
      area: "Guide",
      group: "Start",
      tag: "Examples",
      title: "Example app",
      route: AppRoute.Examples({ search }),
      content: examplesPage
    },
    {
      area: "Guide",
      group: "Concepts",
      tag: "Shapes",
      title: "Shapes",
      route: AppRoute.Shapes({ search }),
      content: shapesPage
    },
    {
      area: "Guide",
      group: "Concepts",
      tag: "Collections",
      title: "Collections",
      route: AppRoute.Collections({ search }),
      content: collectionsPage
    },
    {
      area: "Guide",
      group: "Concepts",
      tag: "ChangeFeeds",
      title: "Change feeds",
      route: AppRoute.ChangeFeeds({ search }),
      content: changeFeedsPage
    },
    {
      area: "Integrations",
      group: "Clients",
      tag: "EffectUi",
      title: "effect-ui",
      route: AppRoute.EffectUi({ search }),
      content: effectUiPage
    },
    {
      area: "Integrations",
      group: "Clients",
      tag: "React",
      title: "React",
      route: AppRoute.React({ search }),
      content: reactPage
    },
    {
      area: "Integrations",
      group: "Servers",
      tag: "SqlClient",
      title: "effect/sql",
      route: AppRoute.SqlClient({ search }),
      content: sqlClientPage
    },
    {
      area: "Integrations",
      group: "Servers",
      tag: "EffectQb",
      title: "effect-qb",
      route: AppRoute.EffectQb({ search }),
      content: effectQbPage
    },
    {
      area: "Integrations",
      group: "Servers",
      tag: "Reylo",
      title: "reylo",
      route: AppRoute.Reylo({ search }),
      content: reyloPage
    },
    {
      area: "Reference",
      group: "Overview",
      tag: "Glossary",
      title: "Glossary",
      route: AppRoute.Glossary({ search }),
      content: glossaryPage
    },
    {
      area: "Reference",
      group: "Overview",
      tag: "DesignNotes",
      title: "Design notes",
      route: AppRoute.DesignNotes({ search }),
      content: designNotesPage
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "SchemaApi",
      title: "@warp/schema",
      route: AppRoute.SchemaApi({ search }),
      content: schemaApiPage
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ServerApi",
      title: "@warp/server",
      route: AppRoute.ServerApi({ search }),
      content: serverApiPage
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ServerQbApi",
      title: "@warp/server-qb",
      route: AppRoute.ServerQbApi({ search }),
      content: serverQbApiPage
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ServerReyloApi",
      title: "@warp/server-reylo",
      route: AppRoute.ServerReyloApi({ search }),
      content: serverReyloApiPage
    },
    {
      area: "Reference",
      group: "Packages",
      tag: "ClientApi",
      title: "@warp/client",
      route: AppRoute.ClientApi({ search }),
      content: clientApiPage
    }
  ]
}

export const getMarkdownPath = ({ route }: typeof GetMarkdownPathInputSchema.Type) =>
  Match.value(AppRoute.print({ ...route, search: {} })).pipe(
    Match.when("/", () => "/index.md"),
    Match.orElse((path) => `${path}.md`)
  )

export const getLlmsIndex = ({ search }: typeof GetPagesInputSchema.Type) => {
  const pages = getPages({ search })
  return (
    [
      "# Warp",
      "> An Effect-native sync engine. Describe the data a screen needs once, as a shape; serve it from Postgres, MySQL or SQLite through effect/sql, effect-qb or reylo; read it from a local collection that stays live, saves itself on the device, and takes writes before the server answers.",
      `Every page is also Markdown: add .md to its address. The whole site in one file: ${siteUrl}/llms-full.txt`,
      ...[...new Set(pages.map((page) => page.group))].map((group) =>
        [
          `## ${group}`,
          ...pages
            .filter((page) => page.group === group)
            .map(
              (page) =>
                `- [${page.title}](${siteUrl}${getMarkdownPath({ route: page.route })}): ${page.content.summary}`
            )
        ].join("\n")
      )
    ].join("\n\n") + "\n"
  )
}

export const getLlmsFull = ({ search }: typeof GetPagesInputSchema.Type) =>
  getPages({ search })
    .map((page) => mapPageToMarkdown({ page: page.content }))
    .join("\n---\n\n")

export const getMarkdownFiles = ({ search }: typeof GetPagesInputSchema.Type) => [
  { path: "/llms.txt", content: getLlmsIndex({ search }) },
  { path: "/llms-full.txt", content: getLlmsFull({ search }) },
  ...getPages({ search }).map((page) => ({
    path: getMarkdownPath({ route: page.route }),
    content: mapPageToMarkdown({ page: page.content })
  }))
]

export const getPageMarkdown = ({ route }: typeof GetMarkdownPathInputSchema.Type) =>
  Match.value(getPages({ search: {} }).find((page) => page.tag === route._tag)).pipe(
    Match.when(undefined, () => undefined),
    Match.orElse((page) => mapPageToMarkdown({ page: page.content }))
  )

export const getRouteTitle = ({ route }: typeof GetMarkdownPathInputSchema.Type) =>
  Match.value(getPages({ search: {} }).find((page) => page.tag === route._tag)).pipe(
    Match.when(undefined, () => notFoundTitle),
    Match.when({ tag: "Introduction" }, () => siteTitle),
    Match.orElse((page) => `${page.title} · warp`)
  )

const getAttribute = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

const getShell = (shell: string, route: typeof GetMarkdownPathInputSchema.Type.route, description: string) => {
  const title = getAttribute(getRouteTitle({ route }))
  return shell
    .replace(
      `<title>${siteTitle}</title>`,
      `<title>${title}</title>\n    <link rel="canonical" href="${siteUrl}${AppRoute.print({ ...route, search: {} })}" />`
    )
    .replaceAll(`content="${getAttribute(siteDescription)}"`, `content="${getAttribute(description)}"`)
    .replace(`<meta property="og:title" content="${siteTitle}" />`, `<meta property="og:title" content="${title}" />`)
}

export const getNotFoundShell = ({ shell }: typeof GetNotFoundShellInputSchema.Type) =>
  shell
    .replace(
      `<title>${siteTitle}</title>`,
      `<title>${notFoundTitle}</title>\n    <meta name="robots" content="noindex" />`
    )
    .replaceAll(`content="${getAttribute(siteDescription)}"`, `content="${getAttribute(notFoundDescription)}"`)
    .replace(
      `<meta property="og:title" content="${siteTitle}" />`,
      `<meta property="og:title" content="${notFoundTitle}" />`
    )

export const getRedirectsFile = ({ redirects }: typeof GetRedirectsFileInputSchema.Type) =>
  redirects.map(({ from, to }) => `${from} ${to} 301`).join("\n") + "\n"

export const getShellFiles = ({ search, shell }: typeof GetShellFilesInputSchema.Type) => {
  const pages = getPages({ search })
  return [
    {
      path: "/sitemap.xml",
      content:
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...pages.map((page) => `  <url><loc>${siteUrl}${AppRoute.print({ ...page.route, search: {} })}</loc></url>`),
          "</urlset>"
        ].join("\n") + "\n"
    },
    { path: "/404.html", content: getNotFoundShell({ shell }) },
    { path: "/_redirects", content: getRedirectsFile({ redirects }) },
    ...pages.map((page) => ({
      path: Match.value(AppRoute.print({ ...page.route, search: {} })).pipe(
        Match.when("/", () => "/index.html"),
        Match.orElse((path) => `${path}.html`)
      ),
      content: getShell(
        shell,
        page.route,
        Match.value(page.tag).pipe(
          Match.when("Introduction", () => siteDescription),
          Match.orElse(() => page.content.summary)
        )
      )
    }))
  ]
}
