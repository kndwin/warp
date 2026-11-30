import { AppApi } from "@warp/example-todo-shared/domain"
import { UserNotFound } from "@warp/example-todo-shared/domain-schema"
import * as Expr from "@warp/schema/expr"
import * as Repository from "@warp/server/repository"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { mapUserRecordToUser } from "./user.pure.map.ts"
import { UserTable } from "./user.constant.ts"
import { UserRecord } from "./user.schema.ts"

export const make = () =>
  HttpApiBuilder.group(
    AppApi,
    "users",
    Effect.fn(function* (handlers) {
      const users = yield* Repository.make(UserTable)
      return handlers.handleAll({
        list: ({ params }) =>
          users.findAll(Expr.eq(UserTable.orgId, params.orgId)).pipe(
            Effect.map((users) => users.map((userRecord) => mapUserRecordToUser({ userRecord }))),
            Effect.orDie
          ),
        rename: ({ params, payload }) =>
          users.findById(params.id).pipe(
            Effect.flatMap((user) => users.update(UserRecord.update.make({ ...user, name: payload.name }))),
            Effect.map((userRecord) => mapUserRecordToUser({ userRecord })),
            Effect.catchTag("NoSuchElementError", () => Effect.fail(new UserNotFound({ id: params.id }))),
            Effect.catchTag(["SchemaError", "SqlError"], Effect.die)
          )
      })
    })
  )
