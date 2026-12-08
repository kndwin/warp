import { Data, Schedule } from "effect"

export type CaptureStrategy = Data.TaggedEnum<{
  Poll: { readonly schedule: Schedule.Schedule<unknown> }
}>

export const CaptureStrategy = Data.taggedEnum<CaptureStrategy>()

export const defaultCapture = CaptureStrategy.Poll({ schedule: Schedule.spaced("20 millis") })
