import { UiSchema } from "@effect/ui"
import { Schema } from "effect"
import { ClientSchema, DatabaseSchema, LookSearchSchema, ModeSchema, QuerySchema } from "../look/look.schema.ts"
import { AppRoute } from "./app.route.ts"

export const AppPropsSchema = Schema.Struct({ route: AppRoute, initialSystem: ModeSchema })

export const AppModelSchema = Schema.Struct({
  route: AppRoute,
  menu: Schema.Boolean,
  system: ModeSchema,
  copied: Schema.Boolean,
  stackMenu: Schema.String
})

export const AppMessageSchema = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  PressedMode: {},
  ChangedSystemMode: { mode: ModeSchema },
  PressedMenu: {},
  ChangedStackMenu: { menu: Schema.String, open: Schema.Boolean },
  PickedClient: { client: ClientSchema },
  PickedQuery: { query: QuerySchema },
  PickedDatabase: { database: DatabaseSchema },
  PressedCopyPage: {},
  CopiedPage: {},
  CopyPageFailed: {},
  ClearedCopiedPage: {}
})

export const GetPagesInputSchema = Schema.Struct({ search: LookSearchSchema })

export const GetMarkdownPathInputSchema = Schema.Struct({ route: AppRoute })

export const GetNotFoundShellInputSchema = Schema.Struct({ shell: Schema.String })

export const GetRedirectsFileInputSchema = Schema.Struct({
  redirects: Schema.Array(Schema.Struct({ from: Schema.String, to: Schema.String }))
})

export const GetShellFilesInputSchema = Schema.Struct({ search: LookSearchSchema, shell: Schema.String })
