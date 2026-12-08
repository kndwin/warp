import { AppApi } from "@warp/example-issues-shared/domain-http-api"
import { ChangeFeed } from "@warp/server/change-feed"
import { ShapeSources } from "@warp/server/shape-sources"
import * as WarpServer from "@warp/server/warp-server"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Migrator, SqlClient } from "effect/sql"
import { CreateIssuesMigration } from "../../feature/issue/issue.migration.ts"
import { IssueShapeSource } from "../../feature/issue/issue.shape-source.ts"
import * as IssueApi from "../../feature/issue/issue-api.make.ts"
import * as MemberApi from "../../feature/member/member-api.make.ts"
import { CreateMembersMigration } from "../../feature/member/member.migration.ts"
import { MemberShapeSource } from "../../feature/member/member.shape-source.ts"
import { CreateProjectsMigration } from "../../feature/project/project.migration.ts"
import { ProjectShapeSource } from "../../feature/project/project.shape-source.ts"

export const Shapes = ShapeSources.layer([IssueShapeSource, ProjectShapeSource, MemberShapeSource])

export const Feed = ChangeFeed.layer()

export const makeMigration = () =>
  Migrator.make<never>({})({
    loader: Migrator.fromRecord({
      "1_create_members": CreateMembersMigration,
      "2_create_projects": CreateProjectsMigration,
      "3_create_issues": CreateIssuesMigration,
      "4_warp_outbox": WarpServer.makeMigration().pipe(Effect.provide([Shapes, Feed]))
    })
  })

export const makeDemoSeed = (workspaceId: string) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient
    yield* sql`INSERT INTO members (id, "workspaceId", name, email) VALUES
      (${`${workspaceId}-lin`}, ${workspaceId}, 'Lin', 'lin@example.com'),
      (${`${workspaceId}-sam`}, ${workspaceId}, 'Sam', 'sam@example.com')
      ON CONFLICT (id) DO NOTHING`
    yield* sql`INSERT INTO projects (id, "workspaceId", name) VALUES
      (${`${workspaceId}-sync`}, ${workspaceId}, 'Sync engine'),
      (${`${workspaceId}-docs`}, ${workspaceId}, 'Docs')
      ON CONFLICT (id) DO NOTHING`
    yield* sql`INSERT INTO issues (id, "projectId", "assigneeId", title, closed) VALUES
      (${`${workspaceId}-1`}, ${`${workspaceId}-sync`}, ${`${workspaceId}-lin`}, 'Fan out in Postgres', false),
      (${`${workspaceId}-2`}, ${`${workspaceId}-sync`}, NULL, 'Add an effect-qb adapter', false),
      (${`${workspaceId}-3`}, ${`${workspaceId}-sync`}, ${`${workspaceId}-sam`}, 'Write the outbox trigger', true),
      (${`${workspaceId}-4`}, ${`${workspaceId}-docs`}, ${`${workspaceId}-sam`}, 'Explain shapes', false)
      ON CONFLICT (id) DO NOTHING`
  })

export const make = (config: { readonly streamsUrl: string; readonly publicStreamsUrl?: string | undefined }) =>
  HttpApiBuilder.layer(AppApi).pipe(
    Layer.provide([
      IssueApi.make(),
      MemberApi.make(),
      WarpServer.make(AppApi, { streamsUrl: config.streamsUrl, publicStreamsUrl: config.publicStreamsUrl })
    ]),
    Layer.provide([Shapes, Feed]),
    Layer.provide(FetchHttpClient.layer)
  )
