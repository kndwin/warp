import * as Alchemy from "alchemy"
import * as Cloudflare from "@alchemy.run/cloudflare"
import * as Effect from "effect/Effect"

export default Alchemy.Stack(
  "warp-docs",
  { providers: Cloudflare.providers(), state: Cloudflare.state() },
  Effect.gen(function* () {
    const site = yield* Cloudflare.Website.StaticSite("Docs", {
      name: "warp-docs",
      command: "pnpm run build",
      outdir: "dist",
      domain: "warp.kndwin.dev",
      assets: { notFoundHandling: "single-page-application" },
      memo: { include: ["**/*"], lockfile: true }
    })
    return { url: site.url }
  })
)
