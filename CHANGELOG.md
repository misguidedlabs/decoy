# Changelog

All notable changes to decoy are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions here are the `@msgd/decoy` package. Git tags are `decoy@x.y.z`.

## [Unreleased]

## [0.1.1] - 2026-12-30

Found by running `decoy check` on merged pull requests of cron-parser, ufo and
zod.

### Fixed

- **`check` mutates code a test imports by the package's own name.** In a
  workspace, for a package with no `exports`, the name resolved to the real
  source and not to the copy being mutated. Every such mutation read as "No
  test reached", whatever the tests covered.
- **A package whose `tsconfig.json` extends or references a file above it
  works.** The path was adjusted for a copy two directories down, and decoy's
  is four, so on Vite 7 and older every test file failed to load. A list of
  `extends` is adjusted too, and TypeScript 7 no longer skips it.
- **A failing baseline names its tests however many there are.** Past about a
  hundred, the error named none. It lists the first ten and counts the rest,
  and a message of several lines no longer ends the list.
- **`check --json` prints JSON when the check could not finish**: `status`
  is `"failed"`, with the error's code, message and hint, and every failing
  test. It printed nothing to stdout.
- **The tests run with the variables the `test` script sets**, such as
  `cross-env TZ=UTC jest` or `export TZ=UTC && jest`, also through a script it
  calls with the package manager. The baseline failed without them. `--json`
  shows them as `runner.env`. Only values written out in full are read: one
  the shell would expand is not, and neither is `NODE_OPTIONS`. A script
  started another way, such as `run-s unit`, is not followed. The
  failing-baseline hint now names the environment as a cause.
- **Vitest before 2 is refused with `CHECK_RUNNER`.** It ended in a stack
  trace.
- **A test config that loads a file from outside the package is refused, with
  the file's name**, wherever in the package the config is. It ended in the
  bundler's stack trace.

### Changed

- **`decoy --help` opens with `check`.** Its first line described change
  intelligence and task orchestration.
- **The npm keywords describe `check`**: mutation testing, Vitest, Jest and
  Stryker, in place of the task-runner ones.
- **Vitest 2 and 3 are listed as working**, tried on 2.0.3 and 3.1.1. CI runs
  4.1 and 5.1.
- **The README's install line names pnpm, Yarn and Bun.** `npm install` fails
  in a repository another package manager runs.

## [0.1.0] - 2026-12-23

The first release. `0.x` is honest about where the project is: breaking
changes ship in minor releases and are recorded here.

### Added

- **`decoy check`** mutates the lines a change touches, runs your tests
  against each mutation, and lists the mutations nobody noticed, each with
  what to review. It works on the first run, with no history and no config,
  on Vitest and Jest packages, and leaves the working tree as it was. It runs
  on StrykerJS. See [docs/check.md](./docs/check.md).
- **`decoy init`** sets a repository up for pull request reports: it detects
  how the repository installs, tests and runs CI, shows the changes as a
  diff, and applies them on confirmation.
- **Pull request reports.** `pr report` describes what a change affects, the
  tests to run and why, and what nothing verifies; `pr check` classifies it.
  The workflow `init` writes keeps one comment on each pull request up to
  date.
- **The Vitest adapter**, `@msgd/decoy/vitest`, predicts beside a test run in
  CI and reconciles the prediction with what failed. It never fails a run.
- **Change analysis**: `impact` (report-only; the full suite should still
  run), `diff` and `workspace check`.
- **The task runner**: `build`, `run`, `doctor`, `insight` and `env`, with a
  local content cache, configured by `decoy.config.ts`.

[Unreleased]: https://github.com/misguidedlabs/decoy/compare/decoy@0.1.1...HEAD
[0.1.1]: https://github.com/misguidedlabs/decoy/compare/decoy@0.1.0...decoy@0.1.1
[0.1.0]: https://github.com/misguidedlabs/decoy/releases/tag/decoy@0.1.0
