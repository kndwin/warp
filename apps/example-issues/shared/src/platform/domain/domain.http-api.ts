import { WarpGroup } from "@warp/schema/protocol"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { MemberRowSchema } from "./domain.schema.ts"

export const MembersGroup = HttpApiGroup.make("members").add(
  HttpApiEndpoint.get("list", "/workspaces/:workspaceId/members", {
    params: { workspaceId: Schema.String },
    success: Schema.Array(MemberRowSchema)
  })
)

export const AppApi = HttpApi.make("issues").add(MembersGroup).add(WarpGroup)
