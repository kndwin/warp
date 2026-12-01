import * as Shape from "@warp/schema/shape"
import { Schema } from "effect"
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
