import { Column, Table } from "effect-qb"

export const ProjectTable = Table.make("projects", {
  id: Column.text().pipe(Column.primaryKey),
  workspaceId: Column.text(),
  name: Column.text()
})
