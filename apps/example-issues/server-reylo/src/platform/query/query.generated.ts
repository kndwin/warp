// Written by `reylo generate typescript` from ../../**/*.sql: edit the queries and run it again, never this file.
import * as reylo from "reylo";
import type { Query } from "reylo";

/**
 * ```sql
 * select id
 * from issues
 * where id = :id
 * ```
 */
export const issueById = reylo.defineMysqlQuery({
  sql: "select id\nfrom issues\nwhere id = :id\n",
  params: ["id"],
  cardinality: "maybeOne",
  readOnly: true,
  text: "select id\nfrom issues\nwhere id = ?",
  order: ["id"],
  marks: [[33,34]],
  inputs: {"id":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [["id","text"]],
  row: (v) => ({ "id": v[0] }),
  source: "src/feature/issue/issue-by-id.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string"}},"required":["id"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","anyOf":[{"type":"object","properties":{"id":{"type":"string","maxLength":64}},"required":["id"]},{"type":"null"}]}},
}) as Query<{ id: string }, { id: string }, "maybeOne", "mysql", import("reylo").MysqlQueryError<{
  "ER_DATA_TOO_LONG": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "WARN_DATA_TRUNCATED": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string | number | bigint | Uint8Array): string }] } };
};
export declare namespace issueById {
  type Params = { id: string };
  type Row = { id: string };
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_DATA_TOO_LONG": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "WARN_DATA_TRUNCATED": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  }>;
}

/**
 * ```sql
 * select id, projectId, assigneeId, title, closed
 * from issues
 * where projectId = :projectId
 * ```
 */
export const issuesByProject = reylo.defineMysqlQuery({
  sql: "select id, projectId, assigneeId, title, closed\nfrom issues\nwhere projectId = :projectId\n",
  params: ["projectId"],
  cardinality: "many",
  readOnly: true,
  text: "select id, projectId, assigneeId, title, closed\nfrom issues\nwhere projectId = ?",
  order: ["projectId"],
  marks: [[78,79]],
  inputs: {"projectId":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [["id","text"],["projectId","text"],["assigneeId","text"],["title","text"],["closed","bool"]],
  row: (v) => ({ "id": v[0], "projectId": v[1], "assigneeId": v[2], "title": v[3], "closed": v[4] }),
  source: "src/feature/issue/issues-by-project.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"projectId":{"type":"string"}},"required":["projectId"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string","maxLength":64},"projectId":{"type":"string","maxLength":64},"assigneeId":{"anyOf":[{"type":"string","maxLength":64},{"type":"null"}]},"title":{"type":"string","maxLength":255},"closed":{"type":"boolean"}},"required":["id","projectId","assigneeId","title","closed"]}}},
}) as Query<{ projectId: string }, { id: string; projectId: string; assigneeId: string | null; title: string; closed: boolean }, "many", "mysql", import("reylo").MysqlQueryError<{
  "ER_DATA_TOO_LONG": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "WARN_DATA_TRUNCATED": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "projectId"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "assigneeId"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "title"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "closed"; decode(value: string | number | bigint | Uint8Array): boolean }] } };
};
export declare namespace issuesByProject {
  type Params = { projectId: string };
  type Row = { id: string; projectId: string; assigneeId: string | null; title: string; closed: boolean };
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_DATA_TOO_LONG": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "WARN_DATA_TRUNCATED": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  }>;
}

/**
 * ```sql
 * select id, workspaceId, name
 * from members
 * where id = :id
 * ```
 */
export const memberById = reylo.defineMysqlQuery({
  sql: "select id, workspaceId, name\nfrom members\nwhere id = :id\n",
  params: ["id"],
  cardinality: "maybeOne",
  readOnly: true,
  text: "select id, workspaceId, name\nfrom members\nwhere id = ?",
  order: ["id"],
  marks: [[53,54]],
  inputs: {"id":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [["id","text"],["workspaceId","text"],["name","text"]],
  row: (v) => ({ "id": v[0], "workspaceId": v[1], "name": v[2] }),
  source: "src/feature/member/member-by-id.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"id":{"type":"string"}},"required":["id"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","anyOf":[{"type":"object","properties":{"id":{"type":"string","maxLength":64},"workspaceId":{"type":"string","maxLength":64},"name":{"type":"string","maxLength":255}},"required":["id","workspaceId","name"]},{"type":"null"}]}},
}) as Query<{ id: string }, { id: string; workspaceId: string; name: string }, "maybeOne", "mysql", import("reylo").MysqlQueryError<{
  "ER_DATA_TOO_LONG": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "email" | "id" | "name" | "workspaceId" };
  "WARN_DATA_TRUNCATED": { column: "email" | "id" | "name" | "workspaceId" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "workspaceId"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "name"; decode(value: string | number | bigint | Uint8Array): string }] } };
};
export declare namespace memberById {
  type Params = { id: string };
  type Row = { id: string; workspaceId: string; name: string };
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_DATA_TOO_LONG": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "email" | "id" | "name" | "workspaceId" };
    "WARN_DATA_TRUNCATED": { column: "email" | "id" | "name" | "workspaceId" };
  }>;
}

/**
 * ```sql
 * select id, workspaceId, name
 * from members
 * where workspaceId = :workspaceId
 * order by name
 * ```
 */
export const membersByWorkspace = reylo.defineMysqlQuery({
  sql: "select id, workspaceId, name\nfrom members\nwhere workspaceId = :workspaceId\norder by name\n",
  params: ["workspaceId"],
  cardinality: "many",
  readOnly: true,
  text: "select id, workspaceId, name\nfrom members\nwhere workspaceId = ?\norder by name",
  order: ["workspaceId"],
  marks: [[62,63]],
  inputs: {"workspaceId":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [["id","text"],["workspaceId","text"],["name","text"]],
  row: (v) => ({ "id": v[0], "workspaceId": v[1], "name": v[2] }),
  source: "src/feature/member/members-by-workspace.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"workspaceId":{"type":"string"}},"required":["workspaceId"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string","maxLength":64},"workspaceId":{"type":"string","maxLength":64},"name":{"type":"string","maxLength":255}},"required":["id","workspaceId","name"]}}},
}) as Query<{ workspaceId: string }, { id: string; workspaceId: string; name: string }, "many", "mysql", import("reylo").MysqlQueryError<{
  "ER_DATA_TOO_LONG": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "email" | "id" | "name" | "workspaceId" };
  "WARN_DATA_TRUNCATED": { column: "email" | "id" | "name" | "workspaceId" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "workspaceId"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "name"; decode(value: string | number | bigint | Uint8Array): string }] } };
};
export declare namespace membersByWorkspace {
  type Params = { workspaceId: string };
  type Row = { id: string; workspaceId: string; name: string };
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_DATA_TOO_LONG": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "email" | "id" | "name" | "workspaceId" };
    "WARN_DATA_TRUNCATED": { column: "email" | "id" | "name" | "workspaceId" };
  }>;
}

/**
 * ```sql
 * select id, workspaceId, name
 * from projects
 * where workspaceId = :workspaceId
 * ```
 */
export const projectsByWorkspace = reylo.defineMysqlQuery({
  sql: "select id, workspaceId, name\nfrom projects\nwhere workspaceId = :workspaceId\n",
  params: ["workspaceId"],
  cardinality: "many",
  readOnly: true,
  text: "select id, workspaceId, name\nfrom projects\nwhere workspaceId = ?",
  order: ["workspaceId"],
  marks: [[63,64]],
  inputs: {"workspaceId":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [["id","text"],["workspaceId","text"],["name","text"]],
  row: (v) => ({ "id": v[0], "workspaceId": v[1], "name": v[2] }),
  source: "src/feature/project/projects-by-workspace.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"workspaceId":{"type":"string"}},"required":["workspaceId"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"array","items":{"type":"object","properties":{"id":{"type":"string","maxLength":64},"workspaceId":{"type":"string","maxLength":64},"name":{"type":"string","maxLength":255}},"required":["id","workspaceId","name"]}}},
}) as Query<{ workspaceId: string }, { id: string; workspaceId: string; name: string }, "many", "mysql", import("reylo").MysqlQueryError<{
  "ER_DATA_TOO_LONG": { column: "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "id" | "name" | "workspaceId" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "id" | "name" | "workspaceId" };
  "WARN_DATA_TRUNCATED": { column: "id" | "name" | "workspaceId" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [{ readonly name: "id"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "workspaceId"; decode(value: string | number | bigint | Uint8Array): string }, { readonly name: "name"; decode(value: string | number | bigint | Uint8Array): string }] } };
};
export declare namespace projectsByWorkspace {
  type Params = { workspaceId: string };
  type Row = { id: string; workspaceId: string; name: string };
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_DATA_TOO_LONG": { column: "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "id" | "name" | "workspaceId" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "id" | "name" | "workspaceId" };
    "WARN_DATA_TRUNCATED": { column: "id" | "name" | "workspaceId" };
  }>;
}

/**
 * ```sql
 * update members
 * set name = :name
 * where id = :id
 * ```
 */
export const renameMember = reylo.defineMysqlQuery({
  sql: "update members\nset name = :name\nwhere id = :id\n",
  params: ["name","id"],
  cardinality: "none",
  text: "update members\nset name = ?\nwhere id = ?",
  order: ["name","id"],
  marks: [[26,27],[39,40]],
  inputs: {"name":{"type":{"kind":"text","size":{"max":255},"label":"varchar"},"nullable":false},"id":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [],
  source: "src/feature/member/rename-member.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"name":{"type":"string","maxLength":255},"id":{"type":"string"}},"required":["name","id"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"null"}},
}) as Query<{ name: string; id: string }, never, "none", "mysql", import("reylo").MysqlQueryError<{
  "ER_BAD_NULL_ERROR": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_DATA_TOO_LONG": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_DUP_ENTRY": { key: "members.PRIMARY" };
  "ER_DUP_ENTRY_WITH_KEY_NAME": { key: "members.PRIMARY" };
  "ER_NO_DEFAULT_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "email" | "id" | "name" | "workspaceId" };
  "WARN_DATA_TRUNCATED": { column: "email" | "id" | "name" | "workspaceId" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [] } };
};
export declare namespace renameMember {
  type Params = { name: string; id: string };
  type Row = never;
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_BAD_NULL_ERROR": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_DATA_TOO_LONG": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_DUP_ENTRY": { key: "members.PRIMARY" };
    "ER_DUP_ENTRY_WITH_KEY_NAME": { key: "members.PRIMARY" };
    "ER_NO_DEFAULT_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "email" | "id" | "name" | "workspaceId" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "email" | "id" | "name" | "workspaceId" };
    "WARN_DATA_TRUNCATED": { column: "email" | "id" | "name" | "workspaceId" };
  }>;
}

/**
 * ```sql
 * update issues
 * set title = trim(coalesce(:title::nullable(text), title)),
 *   closed = coalesce(:closed::nullable(int), closed),
 *   projectId = coalesce(:projectId::nullable(text), projectId)
 * where id = :id
 * ```
 */
export const updateIssue = reylo.defineMysqlQuery({
  sql: "update issues\nset title = trim(coalesce(:title::nullable(text), title)),\n  closed = coalesce(:closed::nullable(int), closed),\n  projectId = coalesce(:projectId::nullable(text), projectId)\nwhere id = :id\n",
  params: ["title","closed","projectId","id"],
  cardinality: "none",
  text: "update issues\nset title = trim(coalesce(?, title)),\n  closed = coalesce(CAST(? AS SIGNED), closed),\n  projectId = coalesce(?, projectId)\nwhere id = ?",
  order: ["title","closed","projectId","id"],
  marks: [[40,41],[77,78],[123,124],[148,149]],
  inputs: {"title":{"type":{"kind":"text","label":"varchar"},"cast":"text","nullable":true},"closed":{"type":{"kind":"integer","bits":32},"cast":"int","nullable":true},"projectId":{"type":{"kind":"text","label":"varchar"},"cast":"text","nullable":true},"id":{"type":{"kind":"text","label":"varchar"},"nullable":false}},
  columns: [],
  source: "src/feature/issue/update-issue.sql",
  sqlcommenter: true,
  jsonSchema: {"input":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"title":{"type":["string","null"]},"closed":{"anyOf":[{"type":"integer","format":"int32"},{"type":"null"}]},"projectId":{"type":["string","null"]},"id":{"type":"string"}},"required":["id"],"additionalProperties":false},"output":{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"null"}},
  checks: reylo.checks,
}) as Query<{ title?: string | null; closed?: number | null; projectId?: string | null; id: string }, never, "none", "mysql", import("reylo").MysqlQueryError<{
  "ER_BAD_NULL_ERROR": { column: "closed" | "id" | "projectId" | "title" };
  "ER_CHECK_CONSTRAINT_VIOLATED": { constraint: "issues_chk_1" };
  "ER_DATA_TOO_LONG": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_DUP_ENTRY": { key: "issues.PRIMARY" };
  "ER_DUP_ENTRY_WITH_KEY_NAME": { key: "issues.PRIMARY" };
  "ER_NO_DEFAULT_FOR_FIELD": { column: "closed" | "id" | "projectId" | "title" };
  "ER_TRUNCATED_WRONG_VALUE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "ER_WARN_DATA_OUT_OF_RANGE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  "WARN_DATA_TRUNCATED": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
}>> & {
  readonly source: string;
  readonly "~standard": { readonly query: { readonly columns: readonly [] } };
};
export declare namespace updateIssue {
  type Params = { title?: string | null; closed?: number | null; projectId?: string | null; id: string };
  type Row = never;
  type QueryError = import("reylo").MysqlQueryError<{
    "ER_BAD_NULL_ERROR": { column: "closed" | "id" | "projectId" | "title" };
    "ER_CHECK_CONSTRAINT_VIOLATED": { constraint: "issues_chk_1" };
    "ER_DATA_TOO_LONG": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_DUP_ENTRY": { key: "issues.PRIMARY" };
    "ER_DUP_ENTRY_WITH_KEY_NAME": { key: "issues.PRIMARY" };
    "ER_NO_DEFAULT_FOR_FIELD": { column: "closed" | "id" | "projectId" | "title" };
    "ER_TRUNCATED_WRONG_VALUE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_TRUNCATED_WRONG_VALUE_FOR_FIELD": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "ER_WARN_DATA_OUT_OF_RANGE": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
    "WARN_DATA_TRUNCATED": { column: "assigneeId" | "closed" | "id" | "projectId" | "title" };
  }>;
}
