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
  (`feature/query-collection`) or the live query (`feature/live-query`). In `@warp/server` it's a
  service (`feature/shapes`, `feature/mutations`).
- **platform/** holds what several features share (`platform/expr`, `platform/collection`,
  `platform/durable-stream`), and composition, which is allowed to import features
  (`platform/warp-server`).
- **A feature never imports another feature.** If two features need the same thing, it moves to
  `platform/`. If something needs to put features together, it lives in `platform/`.

Imports go one way: `platform/<shared>` ← `feature/*` ← `platform/<composition>`. Packages import
each other only through `package.json` `exports`.

## ✅ a feature using the platform

```ts good path=packages/__rules__/src/feature/greet/greet.pure.ts
import type { GetGreetingInput } from "../../platform/text/text.schema.ts"

export const getGreeting = ({ name }: GetGreetingInput) => `Hello, ${name}`
```

## ❌ a file outside feature/ and platform/ → feature-folders/layout

```ts bad path=packages/__rules__/src/loose.constant.ts
export const loose = 1
```

## ❌ a feature importing another → feature-folders/no-cross-feature-imports

```ts bad path=packages/__rules__/src/feature/farewell/farewell.pure.ts
import { getGreeting } from "../greet/greet.pure.ts"
import type { GetFarewellInput } from "./farewell.schema.ts"

export const getFarewell = ({ name }: GetFarewellInput) => `${getGreeting({ name })}, and goodbye`
```
