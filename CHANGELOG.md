# Changelog

All notable changes to `@conversationos/bible-chassis` are recorded
here. The format follows [Keep a Changelog](https://keepachangelog.com/)
and the project adheres to [Semantic Versioning](https://semver.org/).

## [0.3.0] — 2026-05-17

Components lift. The full chassis rendering surface is now in place —
Reader, OperationalStrip, LiveBeat, LatestEpisodeCard, and
CorrectionsList all rendered through `CustomerConfig`. A customer
repo can now build a working bible against `@conversationos/bible-chassis`
with just `customer.config.ts`, a Reader page, and the editions JSON.
The page-component layer (in 0.4.0) replaces the last hand-authored
Next.js routes with chassis-emitted page components.

### Added

- `src/lib/live.ts` — `useLiveState`, `useLatestEpisode`,
  `formatCountdown`, `formatEpisodeDate`, `nextAirDateFromSchedule`,
  and the supporting schedule parser. Lifted from
  `mornings-live/lib/live.ts`. Now parameterized: callers pass
  `apiBase` (or omit it for `DEFAULT_LIVE_API_BASE`).
- `src/components/Reader.tsx` — the canonical Edition renderer.
  Brand strings come from `config.brand.{fullTitle, tagline, colophon}`;
  footer canonical from `config.domain.canonical`; cover image is
  now an optional `coverImagePath` prop (graceful fallback when
  omitted). Title accent splits on " with " so customers without
  host lines render a single-line title.
- `src/components/OperationalStrip.tsx` — live heartbeat + latest
  episode in one strip. Takes optional `apiBase` from
  `CustomerConfig.live`. Renders nothing on API failure (graceful
  portability degradation per RFC §4.1).
- `src/components/LiveBeat.tsx` — standalone heartbeat module.
- `src/components/LatestEpisodeCard.tsx` — standalone latest-episode
  module.
- `src/components/CorrectionsList.tsx` — the dedicated corrections
  list (used by the /corrections route in 0.4.0).
- `src/components/index.ts` — components subpath wired:
  `@conversationos/bible-chassis/components` exports every component
  with usage examples in the JSDoc.
- 8 NEW Reader parameterization tests (61 total). Render the Reader
  against a synthetic non-MiTL customer config and assert that:
  - brand strings come from config, not hardcoded
  - footer canonical link points at the customer domain
  - title accent splits correctly when " with " is present
  - cover image is optional / gracefully omitted
  - **NO MiTL-specific copy leaks through a non-MiTL render**
    (the bit-flip guard for future regressions)
- Dev deps: `react-dom`, `@testing-library/react`,
  `@testing-library/dom`, `jsdom`. Per-file jsdom environment via
  vitest `@vitest-environment jsdom` annotation.

### Changed

- `useLiveState({slug, schedule})` and `useLatestEpisode({slug})` now
  also accept an optional `apiBase`. Default unchanged; backwards-
  compatible for any caller already on these hooks.

## [0.2.0] — 2026-05-17

Lib lift. Customer repos still cannot fully build against this version
— the React components, page components, and signing-workflow
generator land in 0.3.0. But every pure-data helper the chassis
needs is now in place and exported from
`@conversationos/bible-chassis/build`.

### Added

- `src/lib/canonical.ts` — `canonicalUrl(config, path)` and
  `canonicalRoot(config)`. URL composition driven by
  `CustomerConfig.domain.canonical`. No env-var dependency.
- `src/lib/asset.ts` — `asset(config, path)` and
  `resolvePrefix(config)`. Static-asset path resolution; config wins
  over `NEXT_PUBLIC_ASSET_PREFIX`.
- `src/lib/integrity.ts` — `getEditionProvenance(config, version)`,
  `resolveSigningIdentity(config, version?)`, `resolveEditionsDir`,
  `shortDigest`, `SIGNING_ISSUER`, `DEFAULT_EDITIONS_DIR`. Supports
  signing-identity handoff events for customers transitioning between
  Option 2 and Option 1 (per-customer-repo signing).
- `src/lib/edition-loader.ts` — `loadEditions(config)`,
  `getEdition`, `getCurrentEdition`, `getAllEditionVersions`. Reads
  the customer's editions directory at build time; no per-edition
  hardcoded imports.
- `src/lib/mint/show-page-to-edition.ts` + `index.ts` — the pure
  deterministic Show Page → Edition mapper, lifted from
  `mornings-live/lib/mint/`. Same module ConversationOS
  `mint_edition` calls; parity must hold byte-identically.
- `src/lib/index.ts` — internal lib re-exports.
- `src/build/index.ts` — public subpath now wired:
  `@conversationos/bible-chassis/build` exports every lib helper.
- 45 NEW unit tests (53 total): canonical (9), asset (13), integrity
  (8), mint formatting helpers (15). Synthetic fixtures only — MiTL-
  fixture-dependent roundtrip tests stay in MiTL's repo.

### Changed

- Removed `readonly` modifiers from the `Edition` type tree. They
  made the mapper's builder pattern unworkable without adding value
  (the immutability guarantee comes from Sigstore signatures over
  the serialized bytes, not from TypeScript).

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

### [0.4.0] — page components + signing workflow, target: this week

- Lift the four route components (`app/page.tsx`,
  `app/edition/[version]`, `app/edition/[version]/corrections`,
  `app/integrity`) into the chassis as exported page components.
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
