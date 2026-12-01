import { MutationRejected } from "@warp/schema/protocol-schema"
import { Match, Predicate } from "effect"
import type { MapErrorToRejectionInputSchema } from "./mutations.schema.ts"

export const mapErrorToRejection = ({ error }: typeof MapErrorToRejectionInputSchema.Type): MutationRejected =>
  Match.value(error).pipe(
    Match.when(
      (u: unknown): u is MutationRejected => u instanceof MutationRejected,
      (rejected) => rejected
    ),
    Match.when(
      (u: unknown) => Predicate.isTagged(u, "NoSuchElementError"),
      () => new MutationRejected({ reason: "row not found" })
    ),
    Match.when(Predicate.hasProperty("message"), (other) => new MutationRejected({ reason: String(other.message) })),
    Match.orElse((other) => new MutationRejected({ reason: String(other) }))
  )
