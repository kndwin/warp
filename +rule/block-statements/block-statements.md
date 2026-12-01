# rule: block statements

An `if` or `else` body is **always a block**, even when it's one statement:

```ts
if (row === undefined) {
  return undefined
}
```

- One shape for every branch, so adding a second statement never changes the first, and the formatter never has
  to decide between one line and three.
- `else if` chains are fine; each body is still a block.
- `oxlint --fix` with `curly` adds the braces.

## ✅

```ts good
export const getLabel = (done: boolean) => {
  if (done) {
    return "Done"
  }
  return "Todo"
}
```

## ❌ an inline if → block-statements/if

```ts bad
export const getLabel = (done: boolean) => {
  if (done) return "Done"
  return "Todo"
}
```

## ❌ an inline else → block-statements/if

```ts bad
export const getLabel = (done: boolean) => {
  if (done) {
    return "Done"
  } else return "Todo"
}
```
