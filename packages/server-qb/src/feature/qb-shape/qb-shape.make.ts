import type * as Shape from "@warp/schema/shape"
import * as ShapeSource from "@warp/server/shape-source"
import { Effect } from "effect"
import { Query, Table } from "effect-qb"
import * as QbSql from "../../platform/qb-sql/qb-sql.make.ts"

type Fits<S extends Shape.Any, T extends Table.AnyTable> =
  Exclude<keyof Shape.Row<S>, keyof Table.SelectOf<T>> extends never
    ? Shape.Row<S> extends Pick<Table.SelectOf<T>, keyof Shape.Row<S> & keyof Table.SelectOf<T>>
      ? unknown
      : never
    : never

type Predicate = Parameters<typeof Query.where>[0]

const quote = (name: string) => `"${name.replaceAll(`"`, `""`)}"`

const groupsWithUniqueKeys = <A>(items: ReadonlyArray<A>, keyOf: (a: A) => string) => {
  const groups: Array<{
    readonly keys: Set<string>
    readonly items: Array<{ readonly at: number; readonly item: A }>
  }> = []
  items.forEach((item, at) => {
    const key = keyOf(item)
    const group = groups.find((g) => !g.keys.has(key))
    if (group) {
      group.keys.add(key)
      group.items.push({ at, item })
      return
    }
    groups.push({ keys: new Set([key]), items: [{ at, item }] })
  })
  return groups
}

export const make = <S extends Shape.Any, T extends Table.AnyTable>(
  shape: S,
  options: { readonly table: T & Fits<S, T>; readonly where: (params: Shape.Params<S>) => Predicate }
) =>
  Effect.gen(function* () {
    const qb = yield* QbSql.make()
    const table = options.table
    const name = (table as unknown as { readonly [key: symbol]: { readonly name: string } })[Table.TypeId]!.name
    const column = (field: string) => (table as unknown as { readonly [field: string]: never })[field]
    const fields = Object.keys(shape.row.fields)
    const selection = Object.fromEntries(fields.map((field) => [field, column(field)]))
    const select = (picked: object, params: Shape.Params<S>): unknown => {
      const plan: any = Query.select(picked as never)
      return plan.pipe(Query.from(table as never), Query.where(options.where(params)))
    }
    const keyOf = (row: { readonly [field: string]: unknown }) => String(row[shape.key])

    const snapshot = (params: Shape.Params<S>) => qb.run(select(selection, params))

    const matches = Effect.fnUntraced(function* (
      params: Shape.Params<S>,
      rows: ReadonlyArray<{ readonly [field: string]: unknown }>
    ) {
      const hit = rows.map(() => false)
      const rendered = qb.render(select({ warpKey: column(shape.key) }, params))
      for (const group of groupsWithUniqueKeys(rows, keyOf)) {
        const input = JSON.stringify(group.items.map(({ item }) => item))
        const source = `SELECT * FROM jsonb_populate_recordset(NULL::${quote(name)}, $${rendered.params.length + 1}::jsonb)`
        const found = yield* qb.sql.unsafe<{ readonly warpKey: unknown }>(
          `WITH ${quote(name)} AS (${source}) ${rendered.sql}`,
          [...rendered.params, input]
        )
        const keys = new Set(found.map((r) => String(r.warpKey)))
        for (const { at, item } of group.items) {
          hit[at] = keys.has(keyOf(item))
        }
      }
      return hit
    })

    const byKey = (id: string) => Query.eq(column(shape.key), id as never)
    const writes: ShapeSource.Writes<S> = {
      insert: (row) => qb.run(Query.insert(table as never, row as never)).pipe(Effect.asVoid),
      update: (id, patch) =>
        Effect.gen(function* () {
          if (Object.keys(patch).length === 0) {
            return
          }
          yield* qb.run(Query.update(table as never, patch as never).pipe(Query.where(byKey(id))))
        }),
      delete: (id) => qb.run(Query.delete(table as never).pipe(Query.where(byKey(id)))).pipe(Effect.asVoid)
    }

    return ShapeSource.make({ shape, table: name, snapshot, matches, writes })
  })
