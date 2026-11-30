import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react"
import type { IssueItemSchema } from "@warp/example-issues-collections/issue-schema"
import { Cause, Match } from "effect"
import { AsyncResult } from "effect/reactivity"
import { type FormEvent, useState } from "react"
import { InsertIssueAtom, IssueItemsAtom, ProjectNameAtom, UpdateIssueAtom } from "./issue-board.atom.ts"

const getErrorText = (result: AsyncResult.AsyncResult<unknown, unknown>) =>
  Match.value(result).pipe(
    Match.when(AsyncResult.isFailure, (failure) => String(Cause.squash(failure.cause))),
    Match.orElse(() => "")
  )

const IssueRow = ({ issue }: { readonly issue: typeof IssueItemSchema.Type }) => {
  const update = useAtomSet(UpdateIssueAtom)
  return (
    <li className="issue">
      <label>
        <input
          type="checkbox"
          checked={issue.closed}
          onChange={(event) => update({ id: issue.id, patch: { closed: event.currentTarget.checked } })}
        />
        {issue.title}
      </label>
      <span className="muted">{issue.assignee ?? "Unassigned"}</span>
      <button type="button" onClick={() => update({ id: issue.id, patch: { projectId: "demo-docs" } })}>
        Move to Docs
      </button>
    </li>
  )
}

export const IssueBoard = () => {
  const items = useAtomValue(IssueItemsAtom)
  const project = useAtomValue(ProjectNameAtom)
  const [inserted, insert] = useAtom(InsertIssueAtom)
  const updated = useAtomValue(UpdateIssueAtom)
  const [draft, setDraft] = useState("")
  const add = (event: FormEvent) => {
    event.preventDefault()
    const title = draft.trim()
    if (title === "") {
      return
    }
    setDraft("")
    insert(title)
  }
  const rows = AsyncResult.getOrElse(items, () => ({ status: "loading" as const, rows: [] })).rows
  const open = rows.filter((issue) => !issue.closed).length
  const error = getErrorText(inserted) || getErrorText(updated)
  return (
    <main>
      <header>
        <h1>Issues · {AsyncResult.getOrElse(project, () => "")}</h1>
        <span className="muted">{open} open</span>
      </header>
      <form onSubmit={add}>
        <input
          aria-label="New issue"
          placeholder="What's wrong?"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
        />
        <button type="submit">Add</button>
      </form>
      <ul aria-label="Issues">
        {rows.map((issue) => (
          <IssueRow key={issue.id} issue={issue} />
        ))}
      </ul>
      {error && <p className="error">{error}</p>}
    </main>
  )
}
