export const clientLabels = { "effect-ui": "Effect UI", react: "React" } as const

export const queryLabels = { sql: "effect/sql", qb: "effect-qb", reylo: "reylo" } as const

export const databaseLabels = { postgres: "Postgres", mysql: "MySQL", sqlite: "SQLite" } as const

export const databasesByQuery = {
  sql: ["sqlite", "postgres", "mysql"],
  qb: ["postgres"],
  reylo: ["postgres", "mysql"]
} as const
