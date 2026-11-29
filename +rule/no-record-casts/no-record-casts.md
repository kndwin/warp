# rule: no record casts

Code never writes `value as Record<string, unknown>` (or its `Readonly` form) to read a field. The cast tells the
compiler the value is a plain object without checking, so a wrong guess fails at runtime as `undefined`.

| instead of                                  | write                                                                      |
| :------------------------------------------ | :------------------------------------------------------------------------- |
| `(row as Record<string, unknown>)[field]`   | `Predicate.hasProperty(row, field) && row[field]`, or a `Match` on it      |
| `payload as Record<string, unknown>`        | `Schema.decodeUnknownEffect(Schema.Record(Schema.String, Schema.Unknown))` |
| comparing a patch with a row through a cast | `Equal.equals(row[field], value)` after `Predicate.hasProperty`            |

## ✅

```ts good
import { Predicate } from "effect"

export const getTitle = (row: unknown) => Predicate.hasProperty(row, "title") && row.title
```

## ❌ a cast to read a field → no-record-casts/record

```ts bad
export const getTitle = (row: unknown) => (row as Record<string, unknown>)["title"]
```

## ❌ the Readonly form → no-record-casts/record

```ts bad
export const getTitle = (row: unknown) => (row as Readonly<Record<string, unknown>>)["title"]
```
