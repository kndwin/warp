# rule: dsl files

A `*.dsl.ts` file holds the **builders of a small language**: functions whose call sites should
read like the thing they build. `CollectionExpression` is one: `CollectionExpression.and(CollectionExpression.eq(t.orgId, p.orgId), CollectionExpression.isNull(t.deletedAt))`
reads like the SQL it compiles to, which `CollectionExpression.makeAnd({ args: [...] })` would not.

- Exports are functions and types only. Builders take positional arguments and may be variadic.
- Names are short and follow the language, not `+rule/function-names/function-names.md`: `eq`,
  `and`, `isIn`, `startsWith`. Avoid reserved words (`isIn`, not `in`).
- It is a data module, so `+rule/pure-files/pure-files.md` applies: builders return plain data and
  never run effects.
- Builders only assemble a tree; anything that interprets it (compiling, normalising) goes in a
  `*.pure.ts` or `*.pure.map.ts` with its test.

## ✅

```ts good
export interface Col {
  readonly table: string
  readonly name: string
}
export const col = (table: string, name: string): Col => ({ table, name })
export const and = (...args: ReadonlyArray<Col>) => ({ _tag: "And", args })
```

## ❌ a plain value → dsl-files/builders

```ts bad
export const ops = ["eq", "neq"] as const
export const eq = (left: string, right: string) => ({ left, right })
```
