import { WarpGroup } from "@warp/schema/protocol"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { IssuePatchSchema, IssueRejected, MemberNotFound, MemberRowSchema } from "./domain.schema.ts"

export const IssuesGroup = HttpApiGroup.make("issues").add(
  HttpApiEndpoint.patch("update", "/issues/:id", {
    params: { id: Schema.String },
    payload: IssuePatchSchema,
    error: IssueRejected.pipe(HttpApiSchema.status(400))
  })
)

export const MembersGroup = HttpApiGroup.make("members").add(
  HttpApiEndpoint.get("list", "/workspaces/:workspaceId/members", {
    params: { workspaceId: Schema.String },
    success: Schema.Array(MemberRowSchema)
  }),
  HttpApiEndpoint.patch("rename", "/members/:id", {
    params: { id: Schema.String },
    payload: Schema.Struct({ name: Schema.String }),
    success: MemberRowSchema,
    error: MemberNotFound.pipe(HttpApiSchema.status(404))
  })
)

export const AppApi = HttpApi.make("issues").add(IssuesGroup).add(MembersGroup).add(WarpGroup)
