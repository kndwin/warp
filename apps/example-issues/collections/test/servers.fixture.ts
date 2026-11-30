import * as QbServer from "@warp/example-issues-server-qb/server"
import * as ReyloServer from "@warp/example-issues-server-reylo/server"
import * as SqlServer from "@warp/example-issues-server-sql/server"
import { fileURLToPath } from "node:url"
import { makeIssuesApp, pgUrl, postgres, runCli, sqlite } from "./issues.fixture.ts"

const databaseQb = fileURLToPath(new URL("../../server-qb/database", import.meta.url))
const serverReylo = fileURLToPath(new URL("../../server-reylo", import.meta.url))

const effectDbUp = runCli(
  `${databaseQb}/node_modules/.bin/effectdb`,
  ["migrate", "up", "--url", pgUrl, "--log-level", "none"],
  databaseQb
)

const reyloDeploy = runCli(`${serverReylo}/node_modules/.bin/reylo`, ["migrate", "deploy", "--url", pgUrl], serverReylo)

export const servers = [
  { name: "effect/sql server on SQLite", server: SqlServer, app: makeIssuesApp(SqlServer, sqlite) },
  { name: "effect-qb server on Postgres", server: QbServer, app: makeIssuesApp(QbServer, postgres(effectDbUp)) },
  { name: "reylo server on Postgres", server: ReyloServer, app: makeIssuesApp(ReyloServer, postgres(reyloDeploy)) }
]
