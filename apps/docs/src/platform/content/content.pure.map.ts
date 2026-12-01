import { Match } from "effect"
import type {
  MapBlockToMarkdownInputSchema,
  MapFilesToCodeInputSchema,
  MapPageToMarkdownInputSchema
} from "./content.schema.ts"
import { clientLabels, databaseLabels, queryLabels } from "../look/look.constant.ts"
import { isForStack } from "./content.pure.predicate.ts"

const getHeader = (name: string, language: string) =>
  Match.value(language).pipe(
    Match.when("sql", () => `-- ${name}`),
    Match.when("shell", () => `# ${name}`),
    Match.when("plain", () => name),
    Match.orElse(() => `// ${name}`)
  )

export const mapFilesToCode = ({ files, stack }: typeof MapFilesToCodeInputSchema.Type) =>
  files
    .filter((file) => isForStack({ item: file, stack }))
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

const getFence = (code: string) =>
  "`".repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((match) => match[0].length + 1)))

const getInfo = (language: string, title: string | undefined) =>
  [
    Match.value(language).pipe(
      Match.when("shell", () => "bash"),
      Match.when("plain", () => "text"),
      Match.orElse(() => language)
    ),
    ...Match.value(title).pipe(
      Match.when(undefined, () => []),
      Match.orElse((name) => [`title="${name}"`])
    )
  ].join(" ")

const getCodeMarkdown = (code: string, language: string, title?: string) => {
  const fence = getFence(code)
  return `${fence}${getInfo(language, title)}\n${code.trimEnd()}\n${fence}`
}

const getStackLabels = (item: {
  readonly client?: keyof typeof clientLabels
  readonly query?: keyof typeof queryLabels
  readonly database?: keyof typeof databaseLabels
}) => [
  ...Match.value(item.client).pipe(
    Match.when(undefined, () => []),
    Match.orElse((client) => [clientLabels[client]])
  ),
  ...Match.value(item.query).pipe(
    Match.when(undefined, () => []),
    Match.orElse((query) => [queryLabels[query]])
  ),
  ...Match.value(item.database).pipe(
    Match.when(undefined, () => []),
    Match.orElse((database) => [databaseLabels[database]])
  )
]

const getStackNote = (item: Parameters<typeof getStackLabels>[0]) => getStackLabels(item).map((label) => `(${label})`)

const getStackTitle = (title: string | undefined, item: Parameters<typeof getStackLabels>[0]) =>
  Match.value([title, ...getStackLabels(item)].filter((part) => part !== undefined).join(", ")).pipe(
    Match.when("", () => undefined),
    Match.orElse((joined) => joined)
  )

const getCell = (text: string) => text.replaceAll("|", "\\|").replaceAll("\n", " ")

const getTableMarkdown = (columns: ReadonlyArray<string>, rows: ReadonlyArray<ReadonlyArray<string>>) =>
  [
    `| ${columns.map(getCell).join(" | ")} |`,
    `| ${columns.map(() => ":--").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(getCell).join(" | ")} |`)
  ].join("\n")

export const mapBlockToMarkdown = ({ block }: typeof MapBlockToMarkdownInputSchema.Type): string =>
  Match.value(block).pipe(
    Match.tagsExhaustive({
      Text: (text) => [...getStackNote(text), text.text].join(" "),
      Code: (code) => getCodeMarkdown(code.code, code.language, getStackTitle(code.title, code)),
      Files: ({ files }) =>
        files.map((file) => getCodeMarkdown(file.code, file.language, getStackTitle(file.name, file))).join("\n\n"),
      Table: ({ columns, rows }) => getTableMarkdown(columns, rows),
      Cards: ({ cards }) => cards.map((card) => `- **${card.title}** (\`${card.label}\`): ${card.text}`).join("\n"),
      Api: ({ entries }) =>
        entries
          .map((entry) =>
            [
              `### \`${entry.name}\``,
              ...Match.value(entry.signature).pipe(
                Match.when(undefined, () => []),
                Match.orElse((signature) => [getCodeMarkdown(signature, "ts")])
              ),
              entry.text,
              ...Match.value(entry.example).pipe(
                Match.when(undefined, () => []),
                Match.orElse((example) => [getCodeMarkdown(example, entry.language ?? "ts")])
              )
            ].join("\n\n")
          )
          .join("\n\n"),
      Diagram: ({ title, idle, steps }) =>
        [`**${title}**`, `0. ${idle}`, ...steps.map((step, index) => `${index + 1}. ${step.caption}`)].join("\n")
    })
  )

export const mapPageToMarkdown = ({ page }: typeof MapPageToMarkdownInputSchema.Type): string =>
  [
    `# ${page.title}`,
    page.summary,
    ...page.sections.map((section) =>
      [`## ${section.heading}`, ...section.blocks.map((block) => mapBlockToMarkdown({ block }))].join("\n\n")
    )
  ].join("\n\n") + "\n"
