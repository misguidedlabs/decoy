# Changelog

All notable changes to decoy are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Versions here are the `@msgd/decoy` package, which starts at 0.1.0 with the
rename to decoy. Earlier releases are archived under the names they shipped
with: `@blzsky/variant` 0.1.0 through 0.3.0-canary.1 in
[CHANGELOG-variant.md](./CHANGELOG-variant.md), and before that `antiscaler`
0.1.0 through 1.1.1 and `linkctl` 2.0.0 in
[CHANGELOG-archive.md](./CHANGELOG-archive.md). The three series reuse the same
numbers, so they are kept apart rather than interleaved. Git tags tell them
apart: `decoy@x.y.z` for this series, `variant@x.y.z` for the one before, and
bare `vx.y.z` for the oldest.

## [Unreleased]

This becomes 0.1.0, the first release as decoy. The project is renamed and
published under a new npm name, so the version starts over. `0.x` is honest
about where the project is: breaking changes ship in minor releases and are
recorded here.

It is `@blzsky/variant` 0.3.0-canary.2 under the new name. That version was
prepared and never published, so `check` on Jest packages and the rest of
[its entry](./CHANGELOG-variant.md) ship here for the first time.

### Changed

- **The project is renamed from variant to decoy, and the package from
  `@blzsky/variant` to `@msgd/decoy`.** The unscoped `decoy` on npm is an
  unrelated package, so `npx decoy` is not this one: use `npx @msgd/decoy`.
  Nothing answers to the old name, on any surface:
  - The package and its imports: `@msgd/decoy` and `@msgd/decoy/vitest`.
    `@blzsky/variant` keeps the releases it has, the last of them
    0.3.0-canary.1; none is republished as `@msgd/decoy`.
  - The binary is `decoy`.
  - The config file is `decoy.config.ts` (or `.js`, `.mjs`, `.json`). A
    `variant.config.*` is not read.
  - State lives in `.decoy/`. An existing `.variant/` is not read, so the
    cache starts cold and the prediction history starts over; delete it, and
    ignore `.decoy/` in its place.
  - The environment variables are `DECOY_SHADOW` and `DECOY_BASE`.
  - The exports are `DecoyConfig`, `ResolvedDecoyConfig`, `DecoyError`,
    `decoyReporter` and `decoyReporters`.
  - The adapter's line in a test run starts `decoy:`, and the first line of
    the `pr report` markdown is `## Decoy PR Report`.
  - `init` writes `.github/workflows/decoy.yml`. A repository set up under the
    old name keeps its `variant.yml`, its `@blzsky/variant` dependency and the
    import in its test config until they are replaced by hand.
- **It installs without a tag.** `check` was only in the `canary` releases of
  `@blzsky/variant`; here `npm install -D @msgd/decoy` gets it.

[Unreleased]: https://github.com/misguidedlabs/decoy/compare/variant@0.3.0-canary.1...HEAD
