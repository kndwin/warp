import { Equal, Predicate } from "effect"
import { Change, Mutation, type SettleBy } from "./change.constant.ts"

export const isChangeOf = <Row, Create>({
  mutation,
  change,
  by = "values"
}: {
  readonly mutation: Mutation<Row, Create>
  readonly change: Change<Row>
  readonly by?: SettleBy
}): boolean => {
  if (by === "key") {
    return change.key === mutation.key
  }
  return Mutation.$match(mutation, {
    Insert: ({ key }) => Change.$is("Insert")(change) && change.key === key,
    Update: ({ key, patch }) =>
      Change.$is("Update")(change) &&
      change.key === key &&
      Object.entries(patch).every(
        ([field, value]) => Predicate.hasProperty(change.value, field) && Equal.equals(change.value[field], value)
      ),
    Delete: ({ key }) => Change.$is("Delete")(change) && change.key === key
  })
}
