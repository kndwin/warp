import { Context, Effect, Layer, Option, Schema } from "effect"
import { type SnapshotSchema, SnapshotJsonSchema } from "./store.schema.ts"

const decodeSnapshot = Schema.decodeUnknownEffect(SnapshotJsonSchema)
const encodeSnapshot = Schema.encodeEffect(SnapshotJsonSchema)

const fileName = (key: string) => `${encodeURIComponent(key)}.json`

const withLock = <A>(key: string, run: () => Promise<A>) =>
  Effect.promise(() => navigator.locks.request(`warp:${key}`, run))

export class CollectionStore extends Context.Service<
  CollectionStore,
  {
    readonly load: (key: string) => Effect.Effect<Option.Option<typeof SnapshotSchema.Type>>
    readonly save: (key: string, snapshot: typeof SnapshotSchema.Type) => Effect.Effect<void>
  }
>()("@warp/client/collection-store") {
  static readonly layerMemory = Layer.sync(CollectionStore, () => {
    const files = new Map<string, typeof SnapshotSchema.Type>()
    return CollectionStore.of({
      load: (key) => Effect.sync(() => Option.fromNullishOr(files.get(key))),
      save: (key, snapshot) => Effect.sync(() => void files.set(key, snapshot))
    })
  })

  static readonly layerOpfs = (options: { readonly directory: string }) =>
    Layer.effect(
      CollectionStore,
      Effect.gen(function* () {
        const root = yield* Effect.promise(() => navigator.storage.getDirectory())
        const directory = yield* Effect.promise(() => root.getDirectoryHandle(options.directory, { create: true }))

        const read = (key: string) =>
          Effect.tryPromise(async () => {
            const handle = await directory.getFileHandle(fileName(key))
            return (await handle.getFile()).text()
          })

        const write = (key: string, text: string) =>
          withLock(key, async () => {
            const handle = await directory.getFileHandle(fileName(key), { create: true })
            const writable = await handle.createWritable()
            await writable.write(text)
            await writable.close()
          })

        return CollectionStore.of({
          load: (key) => read(key).pipe(Effect.flatMap(decodeSnapshot), Effect.option),
          save: (key, snapshot) =>
            encodeSnapshot(snapshot).pipe(
              Effect.flatMap((text) => write(key, text)),
              Effect.catchCause((cause) => Effect.logWarning("could not persist collection", key, cause))
            )
        })
      })
    )
}
