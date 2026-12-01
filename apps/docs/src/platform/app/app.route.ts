import { Route } from "@effect/ui"
import { Option, Schema } from "effect"
import { ClientApiRoute } from "../../feature/client-api/client-api.route.ts"
import { ChangeFeedsRoute } from "../../feature/change-feeds/change-feeds.route.ts"
import { CollectionsRoute } from "../../feature/collections/collections.route.ts"
import { DesignNotesRoute } from "../../feature/design-notes/design-notes.route.ts"
import { EffectQbRoute } from "../../feature/effect-qb/effect-qb.route.ts"
import { EffectUiRoute } from "../../feature/effect-ui/effect-ui.route.ts"
import { ExamplesRoute } from "../../feature/examples/examples.route.ts"
import { GlossaryRoute } from "../../feature/glossary/glossary.route.ts"
import { GetStartedRoute } from "../../feature/get-started/get-started.route.ts"
import { IntroductionRoute } from "../../feature/introduction/introduction.route.ts"
import { ReactRoute } from "../../feature/react/react.route.ts"
import { ReyloRoute } from "../../feature/reylo/reylo.route.ts"
import { SchemaApiRoute } from "../../feature/schema-api/schema-api.route.ts"
import { ServerApiRoute } from "../../feature/server-api/server-api.route.ts"
import { ServerQbApiRoute } from "../../feature/server-qb-api/server-qb-api.route.ts"
import { ServerReyloApiRoute } from "../../feature/server-reylo-api/server-reylo-api.route.ts"
import { ShapesRoute } from "../../feature/shapes/shapes.route.ts"
import { SqlClientRoute } from "../../feature/sql-client/sql-client.route.ts"
import { LookSearchSchema } from "../look/look.schema.ts"

const getSearch = (search: unknown) =>
  Option.getOrElse(Schema.decodeUnknownOption(LookSearchSchema)(search), () => ({}))

export const AppRoute = Route.union(
  {
    Introduction: IntroductionRoute,
    GetStarted: GetStartedRoute,
    Examples: ExamplesRoute,
    Shapes: ShapesRoute,
    Collections: CollectionsRoute,
    ChangeFeeds: ChangeFeedsRoute,
    EffectUi: EffectUiRoute,
    React: ReactRoute,
    SqlClient: SqlClientRoute,
    EffectQb: EffectQbRoute,
    Reylo: ReyloRoute,
    Glossary: GlossaryRoute,
    SchemaApi: SchemaApiRoute,
    ServerApi: ServerApiRoute,
    ServerQbApi: ServerQbApiRoute,
    ServerReyloApi: ServerReyloApiRoute,
    ClientApi: ClientApiRoute,
    DesignNotes: DesignNotesRoute,
    NotFound: Route.make("/*", { search: LookSearchSchema.fields })
  },
  Route.redirect("/get-started", (_params, search) => ({ _tag: "GetStarted", params: {}, search: getSearch(search) })),
  Route.redirect("/examples", (_params, search) => ({ _tag: "Examples", params: {}, search: getSearch(search) })),
  Route.redirect("/shapes", (_params, search) => ({ _tag: "Shapes", params: {}, search: getSearch(search) })),
  Route.redirect("/collections", (_params, search) => ({ _tag: "Collections", params: {}, search: getSearch(search) })),
  Route.redirect("/change-feeds", (_params, search) => ({
    _tag: "ChangeFeeds",
    params: {},
    search: getSearch(search)
  })),
  Route.redirect("/clients/effect-ui", (_params, search) => ({
    _tag: "EffectUi",
    params: {},
    search: getSearch(search)
  })),
  Route.redirect("/clients/react", (_params, search) => ({ _tag: "React", params: {}, search: getSearch(search) })),
  Route.redirect("/servers/sql-client", (_params, search) => ({
    _tag: "SqlClient",
    params: {},
    search: getSearch(search)
  })),
  Route.redirect("/servers/effect-qb", (_params, search) => ({
    _tag: "EffectQb",
    params: {},
    search: getSearch(search)
  })),
  Route.redirect("/servers/reylo", (_params, search) => ({ _tag: "Reylo", params: {}, search: getSearch(search) })),
  Route.redirect("/design-notes", (_params, search) => ({ _tag: "DesignNotes", params: {}, search: getSearch(search) }))
)
