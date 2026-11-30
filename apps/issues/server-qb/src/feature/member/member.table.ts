import { Column, Table } from "effect-qb"

export const MemberTable = Table.make("members", {
  id: Column.text().pipe(Column.primaryKey),
  workspaceId: Column.text(),
  name: Column.text(),
  email: Column.text()
})
