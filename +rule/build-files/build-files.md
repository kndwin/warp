# rule: build files

A `*.build.ts` file is **tooling**: a script run by Bun during development or CI, such as the lint
plugin, the ast-grep runner or the commit check. It never ships in a `@warp/*` package.

- It may use `node:*`, the file system and child processes.
- Logic that can be pure goes in a `*.pure.ts` with its test (`commit.pure.ts`,
  `kinds.pure.map.ts`). The `.build.ts` files only load inputs, run programs and report.
- Exported functions are named `make`, `load`, `run`, `compile`, `watch` or `scan`
  (`+rule/function-names/function-names.md`).
