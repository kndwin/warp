import { Data } from "effect"

export type Change<Row> = Data.TaggedEnum<{
  Insert: { readonly key: string; readonly value: Row; readonly txid: string | null }
  Update: { readonly key: string; readonly value: Row; readonly txid: string | null }
  Delete: { readonly key: string; readonly txid: string | null }
}>

export interface ChangeDefinition extends Data.TaggedEnum.WithGenerics<1> {
  readonly taggedEnum: Change<this["A"]>
}

export const Change = Data.taggedEnum<ChangeDefinition>()

export type Mutation<Row, Create> = Data.TaggedEnum<{
  Insert: { readonly key: string; readonly row: Create }
  Update: { readonly key: string; readonly patch: Partial<Row> }
  Delete: { readonly key: string }
}>

export interface MutationDefinition extends Data.TaggedEnum.WithGenerics<2> {
  readonly taggedEnum: Mutation<this["A"], this["B"]>
}

export const Mutation = Data.taggedEnum<MutationDefinition>()

export type SettleBy = "values" | "key"
