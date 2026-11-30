import { WarpGroup } from "@warp/schema/protocol"
import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { IssueRowSchema, MemberRowSchema, ProjectRowSchema } from "./domain.schema.ts"

export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String },
  row: IssueRowSchema,
  key: "id"
})

export const ProjectShape = Shape.make("projects", {
  params: { workspaceId: Schema.String },
  row: ProjectRowSchema,
  key: "id"
})

export const MemberShape = Shape.make("members", {
  params: { workspaceId: Schema.String },
  row: MemberRowSchema,
  key: "id"
})

export const MembersGroup = HttpApiGroup.make("members").add(
  HttpApiEndpoint.get("list", "/workspaces/:workspaceId/members", {
    params: { workspaceId: Schema.String },
    success: Schema.Array(MemberRowSchema)
  })
)

export const AppApi = HttpApi.make("issues").add(MembersGroup).add(WarpGroup)
