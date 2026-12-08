import { Effect } from "effect"
import type { ChangeSchema } from "../change-feed/change-feed.schema.ts"
import type { CapturedChangeSchema } from "./change-log.schema.ts"

export const make = () =>
  Effect.sync(() => {
    const entries: Array<{ readonly change: typeof ChangeSchema.Type; readonly tx: number }> = []
    let head = 0
    let tx = 0

    const append = (changes: ReadonlyArray<typeof CapturedChangeSchema.Type>) =>
      Effect.sync(() => {
        if (changes.length === 0) {
          return
        }
        tx++
        for (const change of changes) {
          head++
          entries.push({ change: { ...change, id: head }, tx })
        }
      })

    const readAfter = (position: number, limit: number) =>
      Effect.sync(() => {
        const after = entries.filter((entry) => entry.change.id > position)
        let end = Math.min(after.length, limit)
        const lastTx = after[end - 1]?.tx
        while (end < after.length && after[end]?.tx === lastTx) {
          end++
        }
        return after.slice(0, end).map((entry) => entry.change)
      })

    const trim = (position: number) =>
      Effect.sync(() => {
        let drop = 0
        while (drop < entries.length && (entries[drop]?.change.id ?? 0) <= position) {
          drop++
        }
        entries.splice(0, drop)
      })

    return { append, head: Effect.sync(() => head), readAfter, trim }
  })
