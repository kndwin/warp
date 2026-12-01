import { Schema } from "effect"

export const ShapeMessageSchema = Schema.Union([
  Schema.TaggedStruct("insert", { key: Schema.String, value: Schema.Unknown, txid: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct("update", { key: Schema.String, value: Schema.Unknown, txid: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct("delete", { key: Schema.String, txid: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct("control", { control: Schema.Literals(["snapshot-end", "must-refetch"]) })
])

export const MutationSchema = Schema.Union([
  Schema.TaggedStruct("insert", { shape: Schema.String, value: Schema.Unknown }),
  Schema.TaggedStruct("update", { shape: Schema.String, key: Schema.String, patch: Schema.Unknown }),
  Schema.TaggedStruct("delete", { shape: Schema.String, key: Schema.String })
])

export const ResolvedShapeSchema = Schema.Struct({ streamUrl: Schema.String, generation: Schema.Number })

export const MutationResultSchema = Schema.Struct({ txid: Schema.String })

export class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()("ShapeNotFound", {
  name: Schema.String
}) {}

export class MutationRejected extends Schema.TaggedError<MutationRejected>()("MutationRejected", {
  reason: Schema.String
}) {}
