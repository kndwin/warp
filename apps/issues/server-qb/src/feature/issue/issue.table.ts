import { Check, Column, Query, Table } from "effect-qb"

export const IssueTable = Table.make("issues", {
  id: Column.text().pipe(Column.primaryKey),
  projectId: Column.text(),
  assigneeId: Column.text().pipe(Column.nullable),
  title: Column.text(),
  closed: Column.boolean().pipe(Column.default(Query.literal(false)))
}).pipe(Check.make("issues_title_check", (table) => Query.neq(table.title, "")))
