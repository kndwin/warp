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
import { AppRoute } from "./app.route.ts"
import type { GetPagesInputSchema } from "./app.schema.ts"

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
