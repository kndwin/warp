import * as Rule from "@kndwin/reed/Rule"
import * as RuleDescription from "@kndwin/reed/RuleDescription"
import * as RuleExample from "@kndwin/reed/RuleExample"

export const FeatureFoldersRule = Rule.make({
  id: "feature-folders",
  description: RuleDescription.make({
    title: "Feature and platform folders",
    category: "Workspace",
    summary:
      "Every package, app and tool has the same `src/` layout, after Bulletproof React: `main.ts` (apps only: run the program with its Layers), `feature/<name>/` (one capability: a collection type, a service, a shape) and `platform/<name>/` (what features stand on, and what puts them together).",
    points: [
      "feature/ holds one self-contained capability. In `@warp/client` that's a collection type (`feature/query-collection`) or the collection query (`feature/collection-query`). In `@warp/server` it's a service (`feature/shapes`, `feature/mutations`).",
      "platform/ holds what several features share (`platform/expr`, `platform/collection`, `platform/durable-stream`), and composition, which is allowed to import features (`platform/warp-server`).",
      "A feature never imports another feature, with one exception: another feature's `*.collection.ts`. A collection definition is data, like a Schema, and a feature's views often join collections that other features own (todos show their assignee, a user). Anything else two features need moves to `platform/`, and anything that puts features together lives in `platform/`.",
      "Imports go one way: `platform/<shared>` ← `feature/*` ← `platform/<composition>`. Packages import each other only through `package.json` `exports`."
    ],
    sections: [
      {
        heading: "Where it's checked",
        paragraphs: [
          "The layout is `layout.src` in `reed.config.ts`, checked by `config/layout`: a file outside `feature/<name>/` and `platform/<name>/` (or `src/main.ts` for an app) fails.",
          'Feature isolation is `layout.features` in `reed.config.ts`, checked by `config/feature-isolation`, with `except: [".collection.ts"]` for the one allowed crossing.'
        ]
      }
    ],
    examples: [
      RuleExample.make({
        title: "a feature using the platform",
        file: "packages/x/src/feature/greet/greet.pure.ts",
        code: `
          import type { GetGreetingInputSchema } from "../../platform/text/text.schema.ts"

          export const getGreeting = ({ name }: typeof GetGreetingInputSchema.Type) => \`Hello, \${name}\`
        `
      }),
      RuleExample.make({
        title: "a feature using another feature's collection",
        file: "packages/x/src/feature/todo/todo.collection-query.ts",
        code: `
          import { UserCollection } from "../user/user.collection.ts"

          export const AssigneesCollectionQuery = () => UserCollection
        `
      })
    ]
  })
})
