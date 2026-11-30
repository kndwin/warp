import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { MemberNotFound } from "@warp/example-issues-shared/domain-schema"
import * as ReyloSql from "@warp/server-reylo/reylo-sql"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { memberById, membersByWorkspace, renameMember } from "../../platform/query/query.generated.ts"

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "members",
    Effect.fn(function* (handlers) {
      const reylo = yield* ReyloSql.make()
      return handlers.handleAll({
        list: ({ params }) => reylo.run(membersByWorkspace, { workspaceId: params.workspaceId }).pipe(Effect.orDie),
        rename: ({ params, payload }) =>
          Effect.gen(function* () {
            yield* reylo.run(renameMember, { id: params.id, name: payload.name })
            const member = yield* reylo.run(memberById, { id: params.id })
            if (member === null) {
              return yield* new MemberNotFound({ id: params.id })
            }
            return member
          }).pipe(reylo.sql.withTransaction, Effect.catchTag("SqlError", Effect.die))
      })
    })
  )
