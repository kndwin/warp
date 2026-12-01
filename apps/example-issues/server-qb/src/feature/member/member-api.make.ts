import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { MemberNotFound } from "@warp/example-issues-shared/domain-schema"
import * as QbSql from "@warp/server-qb/qb-sql"
import { Effect } from "effect"
import { Query } from "effect-qb"
import { HttpApiBuilder } from "effect/http-api"
import { MemberTable } from "./member.table.ts"

const columns = { id: MemberTable.id, workspaceId: MemberTable.workspaceId, name: MemberTable.name }

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "members",
    Effect.fn(function* (handlers) {
      const qb = yield* QbSql.make()
      const byId = (id: string) =>
        qb.execute(Query.select(columns).pipe(Query.from(MemberTable), Query.where(Query.eq(MemberTable.id, id))))
      return handlers.handleAll({
        list: ({ params }) =>
          qb
            .execute(
              Query.select(columns).pipe(
                Query.from(MemberTable),
                Query.where(Query.eq(MemberTable.workspaceId, params.workspaceId)),
                Query.orderBy(MemberTable.name)
              )
            )
            .pipe(Effect.orDie),
        rename: ({ params, payload }) =>
          Effect.gen(function* () {
            yield* qb.execute(
              Query.update(MemberTable, { name: payload.name }).pipe(Query.where(Query.eq(MemberTable.id, params.id)))
            )
            const [member] = yield* byId(params.id)
            if (member === undefined) {
              return yield* new MemberNotFound({ id: params.id })
            }
            return member
          }).pipe(Effect.catchTag("SqlError", Effect.die))
      })
    })
  )
