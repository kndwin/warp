import { Html } from "@effect/ui/html"
import { subscriptions } from "./issue-board.subscription.ts"
import { IssueBoardMessageSchema, IssueBoardModelSchema } from "./issue-board.schema.ts"
import { update } from "./issue-board.update.ts"
import { view } from "./issue-board.view.ts"

export const IssueBoardDef = Html.component({
  name: "IssueBoard",
  model: IssueBoardModelSchema,
  message: IssueBoardMessageSchema
})

export const IssueBoard = IssueBoardDef.make({
  init: () => ({ status: "loading", project: "", rows: [], draft: "", error: "" }),
  update: update(IssueBoardDef),
  view: view(IssueBoardDef),
  subscriptions: subscriptions(IssueBoardDef)
})
