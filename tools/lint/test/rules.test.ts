import { join } from "node:path"
import * as ReedVitest from "@kndwin/reed/ReedVitest"

await ReedVitest.runRuleTests({ cwd: join(import.meta.dirname, "..", "..", "..") })
