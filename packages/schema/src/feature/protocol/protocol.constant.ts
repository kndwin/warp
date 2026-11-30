import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import {
  MutationRejected,
  MutationResultSchema,
  MutationSchema,
  ResolvedShapeSchema,
  ShapeNotFound
} from "./protocol.schema.ts"

export const WarpGroup = HttpApiGroup.make("warp")
  .add(
    HttpApiEndpoint.post("resolveShape", "/shapes/:name", {
      params: { name: Schema.String },
      payload: Schema.Record(Schema.String, Schema.Unknown),
      success: ResolvedShapeSchema,
      error: [ShapeNotFound.pipe(HttpApiSchema.status(404)), MutationRejected.pipe(HttpApiSchema.status(400))]
    }),
    HttpApiEndpoint.post("readShape", "/shapes/:name/rows", {
      params: { name: Schema.String },
      payload: Schema.Record(Schema.String, Schema.Unknown),
      success: Schema.Array(Schema.Unknown),
      error: [ShapeNotFound.pipe(HttpApiSchema.status(404)), MutationRejected.pipe(HttpApiSchema.status(400))]
    }),
    HttpApiEndpoint.post("mutate", "/mutations", {
      payload: Schema.Struct({ mutations: Schema.Array(MutationSchema) }),
      success: MutationResultSchema,
      error: MutationRejected.pipe(HttpApiSchema.status(400))
    })
  )
  .prefix("/warp")

export const WarpApi = HttpApi.make("warp").add(WarpGroup)
