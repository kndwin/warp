import { Match } from "effect"
import { databasesByQuery } from "./look.constant.ts"
import { isSupported } from "./look.pure.predicate.ts"
import type {
  GetModeInputSchema,
  GetOtherModeInputSchema,
  GetStackInputSchema,
  GetStackSearchInputSchema,
  GetStackWithDatabaseInputSchema,
  GetStackWithQueryInputSchema,
  StackSchema
} from "./look.schema.ts"

export const getMode = ({ chosen, system }: typeof GetModeInputSchema.Type) =>
  Match.value(chosen).pipe(
    Match.when(undefined, () => system),
    Match.orElse((mode) => mode)
  )

export const getOtherMode = ({ mode }: typeof GetOtherModeInputSchema.Type) =>
  Match.value(mode).pipe(
    Match.when("light", () => "dark" as const),
    Match.orElse(() => "light" as const)
  )

const getDatabaseFor = (query: (typeof StackSchema.Type)["query"], database: (typeof StackSchema.Type)["database"]) =>
  Match.value(isSupported({ query, database })).pipe(
    Match.when(true, () => database),
    Match.orElse(() => databasesByQuery[query][0])
  )

export const getStack = ({ search }: typeof GetStackInputSchema.Type): typeof StackSchema.Type => {
  const query = search.query ?? "sql"
  return {
    client: search.client ?? "effect-ui",
    query,
    database: getDatabaseFor(query, search.database ?? "sqlite")
  }
}

export const getStackWithQuery = ({ stack, query }: typeof GetStackWithQueryInputSchema.Type) => ({
  ...stack,
  query,
  database: getDatabaseFor(query, stack.database)
})

export const getStackWithDatabase = ({ stack, database }: typeof GetStackWithDatabaseInputSchema.Type) => ({
  ...stack,
  database,
  query: Match.value(isSupported({ query: stack.query, database })).pipe(
    Match.when(true, () => stack.query),
    Match.orElse(() => "sql" as const)
  )
})

export const getStackSearch = ({ stack }: typeof GetStackSearchInputSchema.Type) => ({
  query: Match.value(stack.query).pipe(
    Match.when("sql", () => undefined),
    Match.orElse((query) => query)
  ),
  database: Match.value(stack.database).pipe(
    Match.when("sqlite", () => undefined),
    Match.orElse((database) => database)
  )
})
