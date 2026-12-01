import { Route } from "@effect/ui"
import { ChangeFeedsRoute } from "../../feature/change-feeds/change-feeds.route.ts"
import { CollectionsRoute } from "../../feature/collections/collections.route.ts"
import { DesignNotesRoute } from "../../feature/design-notes/design-notes.route.ts"
import { EffectQbRoute } from "../../feature/effect-qb/effect-qb.route.ts"
import { EffectUiRoute } from "../../feature/effect-ui/effect-ui.route.ts"
import { ExamplesRoute } from "../../feature/examples/examples.route.ts"
import { GetStartedRoute } from "../../feature/get-started/get-started.route.ts"
import { IntroductionRoute } from "../../feature/introduction/introduction.route.ts"
import { ReactRoute } from "../../feature/react/react.route.ts"
import { ReyloRoute } from "../../feature/reylo/reylo.route.ts"
import { ShapesRoute } from "../../feature/shapes/shapes.route.ts"
import { SqlClientRoute } from "../../feature/sql-client/sql-client.route.ts"
import { LookSearchSchema } from "../look/look.schema.ts"

export const AppRoute = Route.union({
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
  DesignNotes: DesignNotesRoute,
  NotFound: Route.make("/*", { search: LookSearchSchema.fields })
})
