import { Route } from "@effect/ui"
import { ConceptsRoute } from "../../feature/concepts/concepts.route.ts"
import { ExamplesRoute } from "../../feature/examples/examples.route.ts"
import { GetStartedRoute } from "../../feature/get-started/get-started.route.ts"
import { IntroductionRoute } from "../../feature/introduction/introduction.route.ts"
import { LookSearchSchema } from "../look/look.schema.ts"

export const AppRoute = Route.union({
  Introduction: IntroductionRoute,
  GetStarted: GetStartedRoute,
  Concepts: ConceptsRoute,
  Examples: ExamplesRoute,
  NotFound: Route.make("/*", { search: LookSearchSchema.fields })
})
