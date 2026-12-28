# Changelog

All notable changes to decoy are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions here are the `@msgd/decoy` package. Git tags are `decoy@x.y.z`.

## [Unreleased]

### Changed

- **`decoy --help` opens with `check`.** Its first line described change
  intelligence and task orchestration.
- **The npm keywords describe `check`**: mutation testing, Vitest, Jest and
  Stryker, in place of the task-runner ones.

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

[Unreleased]: https://github.com/misguidedlabs/decoy/compare/decoy@0.1.0...HEAD
[0.1.0]: https://github.com/misguidedlabs/decoy/releases/tag/decoy@0.1.0
