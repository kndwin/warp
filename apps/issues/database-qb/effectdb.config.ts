import { defineConfig } from "effect-db"

export default defineConfig({
  dialect: "postgres",
  db: { url: process.env["DATABASE_URL"] ?? "postgres://warp@localhost:5433/warp_issues_qb" },
  source: { include: ["../server-qb/src/**/*.table.ts"] },
  migrations: { dir: "migrations", table: "effect_qb_migrations" },
  safety: { nonDestructiveDefault: true }
})
