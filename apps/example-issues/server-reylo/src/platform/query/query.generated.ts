// Written by `reylo generate typescript` from ../../**/*.sql: edit the queries and run it again, never this file.
import * as reylo from "reylo";
import type { Query } from "reylo";

/**
 * ```sql
 * select id, "projectId", "assigneeId", title, closed
 * from issues
 * where "projectId" = :projectId
 * ```
 */
export const issuesByProject = reylo.definePostgresQuery({
  sql: "select id, \"projectId\", \"assigneeId\", title, closed\nfrom issues\nwhere \"projectId\" = :projectId\n",
  params: ["projectId"],
  cardinality: "many",
  readOnly: true,
  text: "select id, \"projectId\", \"assigneeId\", title, closed\nfrom issues\nwhere \"projectId\" = $1",
  order: ["projectId"],
  marks: [[84,86]],
  inputs: {"projectId":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":false}},
  columns: [["id","text"],["projectId","text"],["assigneeId","text"],["title","text"],["closed","bool"]],
  row: (v) => ({ "id": v[0], "projectId": v[1], "assigneeId": v[2], "title": v[3], "closed": v[4] }),
  key: ["id"],
  source: "src/feature/issue/issues-by-project.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"projectId":{"type":"string"}},"required":["projectId"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"projectId":{"type":"string"},"assigneeId":{"type":["string","null"]},"title":{"type":"string"},"closed":{"type":"boolean"}},"required":["id","projectId","assigneeId","title","closed"]}}},
}) as Query<{ projectId: string }, { id: string; projectId: string; assigneeId: string | null; title: string; closed: boolean }, "many", "postgres", import("reylo").PostgresQueryError<{}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string): string }, { readonly name: "projectId"; decode(value: string): string }, { readonly name: "assigneeId"; decode(value: string): string }, { readonly name: "title"; decode(value: string): string }, { readonly name: "closed"; decode(value: string): boolean }] } };
};
export declare namespace issuesByProject {
  type Params = { projectId: string };
  type Row = { id: string; projectId: string; assigneeId: string | null; title: string; closed: boolean };
  type QueryError = import("reylo").PostgresQueryError<{}>;
}

/**
 * ```sql
 * select id, "workspaceId", name
 * from members
 * where "workspaceId" = :workspaceId
 * order by name
 * ```
 */
export const membersByWorkspace = reylo.definePostgresQuery({
  sql: "select id, \"workspaceId\", name\nfrom members\nwhere \"workspaceId\" = :workspaceId\norder by name\n",
  params: ["workspaceId"],
  cardinality: "many",
  readOnly: true,
  text: "select id, \"workspaceId\", name\nfrom members\nwhere \"workspaceId\" = $1\norder by name",
  order: ["workspaceId"],
  marks: [[66,68]],
  inputs: {"workspaceId":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":false}},
  columns: [["id","text"],["workspaceId","text"],["name","text"]],
  row: (v) => ({ "id": v[0], "workspaceId": v[1], "name": v[2] }),
  key: ["id"],
  source: "src/feature/member/members-by-workspace.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"workspaceId":{"type":"string"}},"required":["workspaceId"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"workspaceId":{"type":"string"},"name":{"type":"string"}},"required":["id","workspaceId","name"]}}},
}) as Query<{ workspaceId: string }, { id: string; workspaceId: string; name: string }, "many", "postgres", import("reylo").PostgresQueryError<{}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string): string }, { readonly name: "workspaceId"; decode(value: string): string }, { readonly name: "name"; decode(value: string): string }] } };
};
export declare namespace membersByWorkspace {
  type Params = { workspaceId: string };
  type Row = { id: string; workspaceId: string; name: string };
  type QueryError = import("reylo").PostgresQueryError<{}>;
}

/**
 * ```sql
 * select id, "workspaceId", name
 * from projects
 * where "workspaceId" = :workspaceId
 * ```
 */
export const projectsByWorkspace = reylo.definePostgresQuery({
  sql: "select id, \"workspaceId\", name\nfrom projects\nwhere \"workspaceId\" = :workspaceId\n",
  params: ["workspaceId"],
  cardinality: "many",
  readOnly: true,
  text: "select id, \"workspaceId\", name\nfrom projects\nwhere \"workspaceId\" = $1",
  order: ["workspaceId"],
  marks: [[67,69]],
  inputs: {"workspaceId":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":false}},
  columns: [["id","text"],["workspaceId","text"],["name","text"]],
  row: (v) => ({ "id": v[0], "workspaceId": v[1], "name": v[2] }),
  key: ["id"],
  source: "src/feature/project/projects-by-workspace.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"workspaceId":{"type":"string"}},"required":["workspaceId"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string"},"workspaceId":{"type":"string"},"name":{"type":"string"}},"required":["id","workspaceId","name"]}}},
}) as Query<{ workspaceId: string }, { id: string; workspaceId: string; name: string }, "many", "postgres", import("reylo").PostgresQueryError<{}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string): string }, { readonly name: "workspaceId"; decode(value: string): string }, { readonly name: "name"; decode(value: string): string }] } };
};
export declare namespace projectsByWorkspace {
  type Params = { workspaceId: string };
  type Row = { id: string; workspaceId: string; name: string };
  type QueryError = import("reylo").PostgresQueryError<{}>;
}

/**
 * ```sql
 * update members
 * set name = :name
 * where id = :id
 * returning id, "workspaceId", name
 * ```
 */
export const renameMember = reylo.definePostgresQuery({
  sql: "update members\nset name = :name\nwhere id = :id\nreturning id, \"workspaceId\", name\n",
  params: ["name","id"],
  cardinality: "maybeOne",
  text: "update members\nset name = $1\nwhere id = $2\nreturning id, \"workspaceId\", name",
  order: ["name","id"],
  marks: [[26,28],[40,42]],
  inputs: {"name":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":false},"id":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":false}},
  columns: [["id","text"],["workspaceId","text"],["name","text"]],
  row: (v) => ({ "id": v[0], "workspaceId": v[1], "name": v[2] }),
  source: "src/feature/member/rename-member.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"name":{"type":"string"},"id":{"type":"string"}},"required":["name","id"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","anyOf":[{"type":"object","properties":{"id":{"type":"string"},"workspaceId":{"type":"string"},"name":{"type":"string"}},"required":["id","workspaceId","name"]},{"type":"null"}]}},
}) as Query<{ name: string; id: string }, { id: string; workspaceId: string; name: string }, "maybeOne", "postgres", import("reylo").PostgresQueryError<{
  "23502": { column: "email" | "id" | "name" | "workspaceId"; table: "members" };
  "23505": { constraint: "members_pkey"; table: "members" };
  "23514": { table: "members" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string): string }, { readonly name: "workspaceId"; decode(value: string): string }, { readonly name: "name"; decode(value: string): string }] } };
};
export declare namespace renameMember {
  type Params = { name: string; id: string };
  type Row = { id: string; workspaceId: string; name: string };
  type QueryError = import("reylo").PostgresQueryError<{
    "23502": { column: "email" | "id" | "name" | "workspaceId"; table: "members" };
    "23505": { constraint: "members_pkey"; table: "members" };
    "23514": { table: "members" };
  }>;
}

/**
 * ```sql
 * update issues
 * set title = btrim(coalesce(:title::nullable(text), title)),
 *   closed = coalesce(:closed::nullable(boolean), closed),
 *   "projectId" = coalesce(:projectId::nullable(text), "projectId")
 * where id = :id
 * returning id
 * ```
 */
export const updateIssue = reylo.definePostgresQuery({
  sql: "update issues\nset title = btrim(coalesce(:title::nullable(text), title)),\n  closed = coalesce(:closed::nullable(boolean), closed),\n  \"projectId\" = coalesce(:projectId::nullable(text), \"projectId\")\nwhere id = :id\nreturning id\n",
  params: ["title","closed","projectId","id"],
  cardinality: "maybeOne",
  text: "update issues\nset title = btrim(coalesce($1::text, title)),\n  closed = coalesce($2::boolean, closed),\n  \"projectId\" = coalesce($3::text, \"projectId\")\nwhere id = $4\nreturning id",
  order: ["title","closed","projectId","id"],
  marks: [[41,43],[80,82],[127,129],[161,163]],
  inputs: {"title":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":true},"closed":{"type":{"kind":"boolean","label":"bool"},"nullable":true},"projectId":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":true},"id":{"type":{"kind":"text","code_points":[[1,1114111]],"label":"text"},"nullable":false}},
  columns: [["id","text"]],
  row: (v) => ({ "id": v[0] }),
  source: "src/feature/issue/update-issue.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"title":{"type":["string","null"]},"closed":{"type":["boolean","null"]},"projectId":{"type":["string","null"]},"id":{"type":"string"}},"required":["id"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","anyOf":[{"type":"object","properties":{"id":{"type":"string"}},"required":["id"]},{"type":"null"}]}},
}) as Query<{ title?: string | null; closed?: boolean | null; projectId?: string | null; id: string }, { id: string }, "maybeOne", "postgres", import("reylo").PostgresQueryError<{
  "23502": { column: "closed" | "id" | "projectId" | "title"; table: "issues" };
  "23505": { constraint: "issues_pkey"; table: "issues" };
  "23514": { constraint: "issues_title_check"; table: "issues" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string): string }] } };
};
export declare namespace updateIssue {
  type Params = { title?: string | null; closed?: boolean | null; projectId?: string | null; id: string };
  type Row = { id: string };
  type QueryError = import("reylo").PostgresQueryError<{
    "23502": { column: "closed" | "id" | "projectId" | "title"; table: "issues" };
    "23505": { constraint: "issues_pkey"; table: "issues" };
    "23514": { constraint: "issues_title_check"; table: "issues" };
  }>;
}
