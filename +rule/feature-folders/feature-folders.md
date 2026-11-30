# rule: feature and platform folders

Every package, app and tool has the same `src/` layout, after
[Bulletproof React](https://github.com/alan2207/bulletproof-react):

```
src/
  main.ts                 apps only: run the program with its Layers
  feature/<name>/         one capability: a collection type, a service, a shape
  platform/<name>/        what features stand on, and what puts them together
```

- **feature/** holds one self-contained capability. In `@warp/client` that's a collection type
  (`feature/query-collection`) or the collection query (`feature/collection-query`). In `@warp/server` it's a
  service (`feature/shapes`, `feature/mutations`).
- **platform/** holds what several features share (`platform/expr`, `platform/collection`,
  `platform/durable-stream`), and composition, which is allowed to import features
  (`platform/warp-server`).
- **A feature never imports another feature**, with one exception: another feature's `*.collection.ts`. A
  collection definition is data, like a Schema, and a feature's views often join collections that other features
  own (todos show their assignee, a user). Anything else two features need moves to `platform/`, and anything that
  puts features together lives in `platform/`.

Imports go one way: `platform/<shared>` ← `feature/*` ← `platform/<composition>`. Packages import
each other only through `package.json` `exports`.

## ✅ a feature using the platform

```ts good path=packages/__rules__/src/feature/greet/greet.pure.ts
import type { GetGreetingInputSchema } from "../../platform/text/text.schema.ts"

export const getGreeting = ({ name }: typeof GetGreetingInputSchema.Type) => `Hello, ${name}`
```

## ✅ a feature using another feature's collection

```ts good path=packages/__rules__/src/feature/todo/todo.collection-query.ts
import { UserCollection } from "../user/user.collection.ts"

export const AssigneesCollectionQuery = () => UserCollection
```

## ❌ a file outside feature/ and platform/ → feature-folders/layout

```ts bad path=packages/__rules__/src/loose.constant.ts
export const loose = 1
```

## ❌ a feature importing another → feature-folders/no-cross-feature-imports

```ts bad path=packages/__rules__/src/feature/farewell/farewell.pure.ts
import { getGreeting } from "../greet/greet.pure.ts"
import type { GetFarewellInputSchema } from "./farewell.schema.ts"

export const getFarewell = ({ name }: typeof GetFarewellInputSchema.Type) => `${getGreeting({ name })}, and goodbye`
```
