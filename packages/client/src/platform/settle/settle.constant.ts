import { Data, type Duration } from "effect"
import type { Change, Mutation } from "../change/change.constant.ts"

export type SettleStrategy<Row, Create> = Data.TaggedEnum<{
  TransactionId: { readonly txid: string }
  Values: {}
  Key: {}
  Match: { readonly match: (change: Change<Row>, mutation: Mutation<Row, Create>) => boolean }
  Delay: { readonly duration: Duration.Input }
  None: {}
}>

export interface SettleStrategyDefinition extends Data.TaggedEnum.WithGenerics<2> {
  readonly taggedEnum: SettleStrategy<this["A"], this["B"]>
}

export const SettleStrategy = Data.taggedEnum<SettleStrategyDefinition>()
