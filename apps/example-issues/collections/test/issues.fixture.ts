import { NodeHttpServer } from "@effect/platform-node"
import { MysqlClient } from "@effect/sql-mysql2"
import { PgClient } from "@effect/sql-pg"
import { SqliteClient } from "@effect/sql-sqlite-node"
import * as CollectionQuery from "@warp/client/collection-query"
import * as DurableStreamCollection from "@warp/client/durable-stream-collection"
import * as QueryCollection from "@warp/client/query-collection"
import { WarpClient } from "@warp/client/warp-client"
import { DurableStreamsServer } from "@warp/server/durable-streams-server"
import { Effect, Layer, Option, Redacted, Stream } from "effect"
import { FetchHttpClient, type HttpClient, HttpRouter, HttpServer } from "effect/http"
import { SqlClient } from "effect/sql"
import { execFileSync } from "node:child_process"
import { createServer } from "node:http"
import { IssueCollection } from "../src/feature/issue/issue.collection.ts"
import { IssueItemsCollectionQuery } from "../src/feature/issue/issue.collection-query.ts"
import type { IssueItemSchema } from "../src/feature/issue/issue.schema.ts"
import { MemberCollection } from "../src/feature/member/member.collection.ts"
import { ProjectCollection } from "../src/feature/project/project.collection.ts"
import { AppClient } from "../src/platform/api/app-client.service.ts"

export const pgUrl = process.env["WARP_PG_URL"] ?? "postgres://warp@localhost:5433/warp_test"

export const mysqlUrl = process.env["WARP_MYSQL_URL"] ?? "mysql://warp:warp@127.0.0.1:3307/warp_test"

export interface IssuesServer {
  readonly makeMigration: () => unknown
  readonly makeDemoSeed: (workspace: string) => Effect.Effect<void, unknown, SqlClient.SqlClient>
  readonly make: (config: { readonly streamsUrl: string }) => unknown
}

export const runCli = (command: string, args: ReadonlyArray<string>, cwd: string) =>
  Effect.try(() => execFileSync(command, [...args], { cwd, stdio: "pipe" }))

export const postgres = (migrateTables: Effect.Effect<unknown, unknown, SqlClient.SqlClient>) => ({
  client: PgClient.layer({ url: Redacted.make(pgUrl) }) as Layer.Layer<SqlClient.SqlClient, unknown>,
  prepare: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`DROP SCHEMA public CASCADE`
    yield* sql`CREATE SCHEMA public`
    yield* migrateTables
  })
})

export const mysql = (migrateTables: Effect.Effect<unknown, unknown, SqlClient.SqlClient>) => ({
  client: MysqlClient.layer({
    host: new URL(mysqlUrl).hostname,
    port: Number(new URL(mysqlUrl).port),
    database: new URL(mysqlUrl).pathname.slice(1),
    username: decodeURIComponent(new URL(mysqlUrl).username),
    password: Redacted.make(decodeURIComponent(new URL(mysqlUrl).password)),
    poolConfig: { ssl: { rejectUnauthorized: false } }
  }) as Layer.Layer<SqlClient.SqlClient, unknown>,
  prepare: Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    const tables = yield* sql<{ readonly name: string }>`
      SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()`
    for (const { name } of tables) {
      yield* sql`DROP TABLE ${sql(name)}`
    }
    yield* migrateTables
  })
})

export const sqlite = {
  client: SqliteClient.layer({ filename: ":memory:" }) as Layer.Layer<SqlClient.SqlClient, unknown>,
  prepare: Effect.void
}

export const makeIssuesApp = (server: IssuesServer, database: ReturnType<typeof postgres>) => {
  const Database = Layer.effectDiscard(
    Effect.gen(function* () {
      yield* database.prepare
      yield* server.makeMigration() as Effect.Effect<unknown, unknown, SqlClient.SqlClient>
    })
  )
  const Backend = Layer.unwrap(
    Effect.gen(function* () {
      const streams = yield* DurableStreamsServer
      return HttpRouter.serve(server.make({ streamsUrl: streams.url }) as never, { disableLogger: true }).pipe(
        Layer.provideMerge(NodeHttpServer.layer(createServer, { port: 0 }))
      )
    })
  ).pipe(
    Layer.provideMerge(Database),
    Layer.provideMerge(DurableStreamsServer.layer({ port: 0, longPollTimeout: 2_000 })),
    Layer.provideMerge(database.client)
  )
  const Clients = Layer.unwrap(
    Effect.gen(function* () {
      const http = yield* HttpServer.HttpServer
      const { port } = http.address as { readonly port: number }
      const baseUrl = `http://127.0.0.1:${port}`
      return Layer.mergeAll(WarpClient.layer({ baseUrl }), AppClient.layer(baseUrl)).pipe(
        Layer.provideMerge(FetchHttpClient.layer)
      )
    })
  )
  return Clients.pipe(Layer.provideMerge(Backend)) as Layer.Layer<
    WarpClient | AppClient | SqlClient.SqlClient | HttpServer.HttpServer | HttpClient.HttpClient,
    never,
    never
  >
}

export const waitFor = <A>(stream: Stream.Stream<A>, predicate: (a: A) => boolean) =>
  stream.pipe(
    Stream.filter(predicate),
    Stream.runHead,
    Effect.map(Option.getOrThrow),
    Effect.timeoutOrElse({ duration: 5_000, orElse: () => Effect.die(new Error("timed out waiting for the stream")) })
  )

export const labels = (rows: ReadonlyArray<typeof IssueItemSchema.Type>) =>
  rows.map((r) => `${r.title}/${r.assignee ?? "-"}/${Number(r.closed)}`)

export const seeded = ["Add an effect-qb adapter/-/0", "Fan out in Postgres/Lin/0", "Write the outbox trigger/Sam/1"]

export const openWorkspace = (server: IssuesServer, workspace: string) =>
  Effect.gen(function* () {
    yield* server.makeDemoSeed(workspace)
    const issues = yield* DurableStreamCollection.make(IssueCollection.definition, { projectId: `${workspace}-sync` })
    const projects = yield* QueryCollection.make(ProjectCollection.definition, { workspaceId: workspace })
    const members = yield* QueryCollection.make(MemberCollection.definition, { workspaceId: workspace })
    const items = IssueItemsCollectionQuery({ issues, members }).pipe(CollectionQuery.stream)
    yield* waitFor(items, (r) => r.status === "ready" && r.rows.length === 3)
    return { workspace, issues, projects, members, items }
  })
