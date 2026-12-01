import { Match } from "effect"
import type { MapFilesToCodeInputSchema } from "./content.schema.ts"

const getHeader = (name: string, language: string) =>
  Match.value(language).pipe(
    Match.when("sql", () => `-- ${name}`),
    Match.when("shell", () => `# ${name}`),
    Match.when("plain", () => name),
    Match.orElse(() => `// ${name}`)
  )

export const mapFilesToCode = ({ files }: typeof MapFilesToCodeInputSchema.Type) =>
  files
    .reduce<Array<{ readonly language: (typeof files)[number]["language"]; readonly parts: Array<string> }>>(
      (groups, file) => {
        const part = `${getHeader(file.name, file.language)}\n${file.code}`
        const last = groups.at(-1)
        if (last !== undefined && last.language === file.language) {
          last.parts.push(part)
          return groups
        }
        groups.push({ language: file.language, parts: [part] })
        return groups
      },
      []
    )
    .map(({ language, parts }) => ({ language, code: parts.join("\n\n") }))
