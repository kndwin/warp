import { assert, describe, it } from "@effect/vitest"
import * as CollectionExpression from "@warp/schema/collection-expression"
import type { Collection } from "../../platform/collection/collection.make.ts"
import * as LiveQuery from "./live-query.dsl.ts"
import { getRows } from "./live-query.pure.ts"

type Issue = {
  readonly id: string
  readonly projectId: string
  readonly assigneeId: string | null
  readonly title: string
}
type Member = { readonly id: string; readonly name: string }
type Project = { readonly id: string; readonly name: string }

const source = <Row>() => ({}) as Collection<Row, Row, Partial<Row>>
const issues = source<Issue>()
const members = source<Member>()
const projects = source<Project>()

const issueRows: ReadonlyArray<Issue> = [
  { id: "1", projectId: "p1", assigneeId: "m1", title: "b" },
  { id: "2", projectId: "p1", assigneeId: null, title: "a" },
  { id: "3", projectId: "p2", assigneeId: "m2", title: "c" },
  { id: "4", projectId: "gone", assigneeId: "m1", title: "d" }
]
const memberRows: ReadonlyArray<Member> = [
  { id: "m1", name: "Lin" },
  { id: "m2", name: "Sam" }
]
const projectRows: ReadonlyArray<Project> = [
  { id: "p1", name: "Sync" },
  { id: "p2", name: "Docs" }
]

describe("getRows", () => {
  it("chains an inner join and a left join, then filters, orders and selects", () => {
    // Arrange
    const query = LiveQuery.from({ issue: issues }).pipe(
      LiveQuery.innerJoin({ project: projects }, ({ issue, project }) =>
        CollectionExpression.eq(issue.projectId, project.id)
      ),
      LiveQuery.leftJoin({ member: members }, ({ issue, member }) =>
        CollectionExpression.eq(issue.assigneeId, member.id)
      ),
      LiveQuery.where(({ project }) => CollectionExpression.eq(project.name, "Sync")),
      LiveQuery.orderBy(({ issue }) => [issue.title]),
      LiveQuery.select(({ issue, member, project }) => `${issue.title}/${member?.name ?? "-"}/${project.name}`)
    )
    // Act
    const rows = getRows<string>({ plan: query["~plan"], snapshots: [issueRows, projectRows, memberRows] })
    // Assert
    assert.deepStrictEqual(rows, ["a/-/Sync", "b/Lin/Sync"])
  })

  it("keeps an unmatched row of a left join with the joined alias undefined", () => {
    // Arrange
    const query = LiveQuery.from({ issue: issues }).pipe(
      LiveQuery.leftJoin({ project: projects }, ({ issue, project }) =>
        CollectionExpression.eq(issue.projectId, project.id)
      ),
      LiveQuery.where(({ issue }) => CollectionExpression.eq(issue.id, "4"))
    )
    // Act
    const rows = getRows<{ readonly issue: Issue; readonly project: Project | undefined }>({
      plan: query["~plan"],
      snapshots: [issueRows, projectRows]
    })
    // Assert
    assert.deepStrictEqual(rows, [{ issue: issueRows[3]!, project: undefined }])
  })

  it("combines several where steps with and", () => {
    // Arrange
    const query = LiveQuery.from({ issue: issues }).pipe(
      LiveQuery.where(({ issue }) => CollectionExpression.eq(issue.projectId, "p1")),
      LiveQuery.where(({ issue }) => CollectionExpression.isNotNull(issue.assigneeId)),
      LiveQuery.select(({ issue }) => issue.id)
    )
    // Act
    const rows = getRows<string>({ plan: query["~plan"], snapshots: [issueRows] })
    // Assert
    assert.deepStrictEqual(rows, ["1"])
  })

  it("joins on a predicate that isn't an equality by testing every pair", () => {
    // Arrange
    const query = LiveQuery.from({ issue: issues }).pipe(
      LiveQuery.innerJoin({ member: members }, ({ issue, member }) =>
        CollectionExpression.and(
          CollectionExpression.neq(issue.assigneeId, member.id),
          CollectionExpression.eq(issue.id, "3")
        )
      ),
      LiveQuery.select(({ member }) => member.name)
    )
    // Act
    const rows = getRows<string>({ plan: query["~plan"], snapshots: [issueRows, memberRows] })
    // Assert
    assert.deepStrictEqual(rows, ["Lin"])
  })

  it("reads another query as a source", () => {
    // Arrange
    const open = LiveQuery.from({ issue: issues }).pipe(
      LiveQuery.where(({ issue }) => CollectionExpression.isNotNull(issue.assigneeId)),
      LiveQuery.select(({ issue }) => issue)
    )
    const query = LiveQuery.from({ open }).pipe(
      LiveQuery.innerJoin({ member: members }, ({ open, member }) =>
        CollectionExpression.eq(open.assigneeId, member.id)
      ),
      LiveQuery.orderBy(({ open }) => [open.id]),
      LiveQuery.select(({ open, member }) => `${open.id}:${member.name}`)
    )
    const openRows = getRows<Issue>({ plan: open["~plan"], snapshots: [issueRows] })
    // Act
    const rows = getRows<string>({ plan: query["~plan"], snapshots: [openRows, memberRows] })
    // Assert
    assert.deepStrictEqual(rows, ["1:Lin", "3:Sam", "4:Lin"])
  })
})
