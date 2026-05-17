# Changelog

All notable changes to `@conversationos/bible-chassis` are recorded
here. The format follows [Keep a Changelog](https://keepachangelog.com/)
and the project adheres to [Semantic Versioning](https://semver.org/).

## [0.1.0] — 2026-05-17

Initial scaffold. **Types-only release.** Customer repos cannot
build against this version yet; the lift of components, pages, and
build helpers from `morningsinthelab/mornings-live` happens in 0.2.0.

### Added

- Package skeleton: `package.json`, `tsconfig.json`, `tsconfig.build.json`,
  `vitest.config.ts`.
- Public type surface (`src/types/`):
  - `CustomerConfig` and its sub-types (`BrandConfig`, `DomainConfig`,
    `SigningConfig`, `SigningHandoffEvent`, `NetworkConfig`,
    `LegacyConfig`, `LiveDataConfig`).
  - `Edition` and its sub-types (`Section`, `Correction`, `CastMember`,
    `Milestone`, `PullQuote`, `Rules`, `RunningGag`, `VocabEntry`,
    `PreviousName`, `RawEdition`).
  - `normalizeEdition(raw)` — pure normalizer for either-shape Edition
    JSON (legacy `issue` field and current `edition` field).
- Subpath export stubs for `./components`, `./pages`, `./build`,
  populated in 0.2.0.
- CLI stub at `bible-chassis` (errors out with a 0.2.0 note).
- LICENSE (MIT, with customer-property note).
- README documenting the chassis architecture and portability promise.

### Phase

Phase 5A — chassis extraction. See `phase5-bible-chassis-rfc.md` in
the ConversationOS planning archive.

## Planned

### [0.2.0] — chassis lift, target: this week

- Lift `lib/edition.ts`, `lib/integrity.ts`, `lib/canonical.ts`,
  `lib/asset.ts`, `lib/live.ts`, and `lib/mint/*` from `mornings-live`
  into the chassis, parameterized by `CustomerConfig`.
- Lift `components/Reader.tsx`, `components/OperationalStrip.tsx`,
  `components/LiveBeat.tsx`, `components/LatestEpisodeCard.tsx`, and
  `components/CorrectionsList.tsx` into the chassis.
- Lift the four route components (`app/page.tsx`, `app/edition/[version]`,
  `app/edition/[version]/corrections`, `app/integrity`) into the
  chassis as exported page components.
- Generate the `sign-edition.yml` workflow template.
- Byte-identical-output regression tests: re-render every existing
  MiTL Edition through the chassis and diff vs. today's mornings-live
  build.

### [1.0.0] — first stable release

- All types, components, pages, build helpers, and CLI commands
  fully stable and documented.
- MiTL is on the chassis in production at mornings.live.
- At least one second customer bible (Phase 5C pilot) is on the
  chassis in production.
