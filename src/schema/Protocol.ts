/**
 * The sync protocol: an HttpApi group the app adds to its own HttpApi, plus
 * the message format written to each shape's durable stream.
 */
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"

// ---------------------------------------------------------------------------
// Stream messages (one JSON value per change, appended to durable streams)
// ---------------------------------------------------------------------------

export const ShapeMessage = Schema.Union([
  Schema.TaggedStruct("insert", { key: Schema.String, value: Schema.Unknown, txid: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct("update", { key: Schema.String, value: Schema.Unknown, txid: Schema.String }),
  Schema.TaggedStruct("delete", { key: Schema.String, txid: Schema.String }),
  Schema.TaggedStruct("control", { control: Schema.Literals(["snapshot-end", "must-refetch"]) })
])
export type ShapeMessage = typeof ShapeMessage.Type

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export const Mutation = Schema.Union([
  Schema.TaggedStruct("insert", { table: Schema.String, value: Schema.Unknown }),
  Schema.TaggedStruct("update", { table: Schema.String, key: Schema.String, patch: Schema.Unknown }),
  Schema.TaggedStruct("delete", { table: Schema.String, key: Schema.String })
])
export type Mutation = typeof Mutation.Type

export class ShapeNotFound extends Schema.TaggedError<ShapeNotFound>()("ShapeNotFound", {
  name: Schema.String
}) {}

export class MutationRejected extends Schema.TaggedError<MutationRejected>()("MutationRejected", {
  reason: Schema.String
}) {}

// ---------------------------------------------------------------------------
// HttpApi
// ---------------------------------------------------------------------------

export class WarpGroup extends HttpApiGroup.make("warp")
  .add(
    HttpApiEndpoint.post("resolveShape", "/shapes/:name", {
      params: { name: Schema.String },
      payload: Schema.Record(Schema.String, Schema.Unknown),
      success: Schema.Struct({ streamUrl: Schema.String, generation: Schema.Number }),
      error: [
        ShapeNotFound.pipe(HttpApiSchema.status(404)),
        MutationRejected.pipe(HttpApiSchema.status(400))
      ]
    }),
    HttpApiEndpoint.post("mutate", "/mutations", {
      payload: Schema.Struct({ mutations: Schema.Array(Mutation) }),
      success: Schema.Struct({ txid: Schema.String }),
      error: MutationRejected.pipe(HttpApiSchema.status(400))
    })
  )
  .prefix("/warp")
{}

/** What the client talks to. The server serves `WarpGroup` inside the app's own HttpApi. */
export class WarpApi extends HttpApi.make("warp").add(WarpGroup) {}
