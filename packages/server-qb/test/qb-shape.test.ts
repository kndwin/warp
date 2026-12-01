import { assert, describe, layer } from "@effect/vitest"
import * as Shape from "@warp/schema/shape"
import { ChangeFeed } from "@warp/server/change-feed"
import { Effect, Schema } from "effect"
import { Column, Query, Table } from "effect-qb"
import * as QbShape from "../src/feature/qb-shape/qb-shape.make.ts"
import { databases, makeDatabase } from "./databases.fixture.ts"

const ItemShape = Shape.make("items", {
  params: { groupId: Schema.String },
  row: Schema.Struct({ id: Schema.String, groupId: Schema.String, title: Schema.String, done: Schema.Boolean }),
  key: "id"
})

const ItemTable = Table.make("items", {
  id: Column.text().pipe(Column.primaryKey),
  groupId: Column.text(),
  title: Column.text(),
  done: Column.boolean()
})

const ItemShapeSource = QbShape.make(ItemShape, {
  table: ItemTable,
  where: (params) => Query.eq(ItemTable.groupId, params.groupId)
})

const rows = [
  { id: "1", groupId: "a", title: "One", done: false },
  { id: "2", groupId: "a", title: "Two", done: true },
  { id: "3", groupId: "b", title: "Three", done: false }
]

for (const database of databases) {
  describe(`QbShape on ${database.name}`, () => {
    layer(makeDatabase(database), { excludeTestServices: true })((it) => {
      it.effect("writes rows, reads a group back, and matches changed rows against the group", () =>
        Effect.gen(function* () {
          // Arrange
          const source = yield* ItemShapeSource
          const feed = yield* ChangeFeed
          yield* feed.write(Effect.forEach(rows, (row) => source.writes!.insert(row), { discard: true }))
          yield* feed.write(source.writes!.update("1", { done: true }))
          const changed = (yield* feed.readAfter(0)).map((change) => change.new).filter((row) => row !== null)
          // Act
          const snapshot = yield* source.snapshot({ groupId: "a" })
          const matched = yield* source.matches({ groupId: "a" }, changed)
          // Assert
          assert.deepStrictEqual(
            snapshot.toSorted((x, y) => String(x["id"]).localeCompare(String(y["id"]))),
            [
              { id: "1", groupId: "a", title: "One", done: true },
              { id: "2", groupId: "a", title: "Two", done: true }
            ]
          )
          assert.deepStrictEqual(matched, [true, true, false, true])
        })
      )
    })
  })
}
