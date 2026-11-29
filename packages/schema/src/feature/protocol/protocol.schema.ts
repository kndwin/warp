import { Schema } from "effect"

export const ShapeMessageSchema = Schema.Union([
  Schema.TaggedStruct("insert", { key: Schema.String, value: Schema.Unknown, txid: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct("update", { key: Schema.String, value: Schema.Unknown, txid: Schema.String }),
  Schema.TaggedStruct("delete", { key: Schema.String, txid: Schema.String }),
  Schema.TaggedStruct("control", { control: Schema.Literals(["snapshot-end", "must-refetch"]) })
])
export type ShapeMessage = typeof ShapeMessageSchema.Type

export const MutationSchema = Schema.Union([
  Schema.TaggedStruct("insert", { table: Schema.String, value: Schema.Unknown }),
  Schema.TaggedStruct("update", { table: Schema.String, key: Schema.String, patch: Schema.Unknown }),
  Schema.TaggedStruct("delete", { table: Schema.String, key: Schema.String })
])
export type Mutation = typeof MutationSchema.Type

export const ResolvedShapeSchema = Schema.Struct({ streamUrl: Schema.String, generation: Schema.Number })
export type ResolvedShape = typeof ResolvedShapeSchema.Type

export const MutationResultSchema = Schema.Struct({ txid: Schema.String })
export type MutationResult = typeof MutationResultSchema.Type

export class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()("ShapeNotFound", {
  name: Schema.String
}) {}

export class MutationRejected extends Schema.TaggedError<MutationRejected>()("MutationRejected", {
  reason: Schema.String
}) {}
