import { PgClient } from "@effect/sql-pg"
import { Effect, Queue, Schedule } from "effect"
import { SqlClient } from "effect/sql"
import * as CaptureLoop from "../capture-loop/capture-loop.make.ts"
import * as PostgresChangeFeed from "../postgres-change-feed/postgres-change-feed.make.ts"

const text = (value: string) => `'${value.replaceAll(`'`, `''`)}'`

export const make = (options: { readonly fallback: Schedule.Schedule<unknown>; readonly channel: string }) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const pg = yield* PgClient.PgClient
    const feed = yield* PostgresChangeFeed.make()
    const loop = yield* CaptureLoop.make(options.fallback)

    const install = Effect.fn("PostgresNotifyFeed.install")(function* (tables: ReadonlyArray<string>) {
      yield* feed.install(tables)
      yield* sql.unsafe(`
        CREATE OR REPLACE FUNCTION warp_notify() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          PERFORM pg_notify(${text(options.channel)}, '');
          RETURN NULL;
        END $$`)
      for (const t of tables) {
        yield* sql`DROP TRIGGER IF EXISTS warp_notify ON ${sql(t)}`
        yield* sql`
          CREATE TRIGGER warp_notify AFTER INSERT OR UPDATE OR DELETE ON ${sql(t)}
          FOR EACH STATEMENT EXECUTE FUNCTION warp_notify()`
      }
    })

    const listen = Effect.gen(function* () {
      const notifications = yield* pg.listen(options.channel)
      yield* loop.wake
      return yield* Queue.take(notifications).pipe(Effect.andThen(loop.wake), Effect.forever)
    }).pipe(
      Effect.scoped,
      Effect.catchCause((cause) => Effect.logWarning("LISTEN dropped, listening again", cause)),
      Effect.repeat(Schedule.spaced("1 second"))
    )
    yield* Effect.forkScoped(listen)

    return {
      ...feed,
      install,
      write: <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.tap(feed.write(effect), () => loop.wake),
      release: () => Effect.void,
      watch: () => Effect.void,
      follow: loop.follow
    }
  })
