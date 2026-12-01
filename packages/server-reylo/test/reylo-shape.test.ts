import { assert, describe, layer } from "@effect/vitest"
import * as Shape from "@warp/schema/shape"
import { ChangeFeed } from "@warp/server/change-feed"
import { Effect, Schema } from "effect"
import * as ReyloShape from "../src/feature/reylo-shape/reylo-shape.make.ts"
import { databases, makeDatabase } from "./databases.fixture.ts"

const ItemShape = Shape.make("items", {
  params: { groupId: Schema.String },
  row: Schema.Struct({ id: Schema.String, groupId: Schema.String, title: Schema.String, done: Schema.Boolean }),
  key: "id"
})

const texts = {
  SQLite: `select id, "groupId", title, done from items where "groupId" = ?`,
  Postgres: `select id, "groupId", title, done from items where "groupId" = $1`,
  MySQL: "select id, groupId, title, done from items where groupId = ?"
}

const makeQuery = (text: string) => ({
  "~standard": {
    query: {
      text,
      encode: (input: unknown) => [(input as { readonly groupId: string }).groupId],
      output: (rows: ReadonlyArray<{ readonly [column: string]: unknown }>) =>
        rows.map((row) => ({
          id: String(row["id"]),
          groupId: String(row["groupId"]),
          title: String(row["title"]),
          done: Boolean(row["done"])
        }))
    }
  }
})

const rows = [
  { id: "1", groupId: "a", title: "One", done: false },
  { id: "2", groupId: "a", title: "Two", done: true },
  { id: "3", groupId: "b", title: "Three", done: false }
]

for (const database of databases) {
  describe(`ReyloShape on ${database.name}`, () => {
    layer(makeDatabase(database), { excludeTestServices: true })((it) => {
      it.effect("reads a group with the query, and matches changed rows with the query's own SQL", () =>
        Effect.gen(function* () {
          // Arrange
          const source = yield* ReyloShape.make(ItemShape, { table: "items", query: makeQuery(texts[database.name]) })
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
