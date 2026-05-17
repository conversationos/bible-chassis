# Changelog

All notable changes to `@conversationos/bible-chassis` are recorded
here. The format follows [Keep a Changelog](https://keepachangelog.com/)
and the project adheres to [Semantic Versioning](https://semver.org/).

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

### [0.3.0] — components + pages, target: this week

- Lift `components/Reader.tsx`, `components/OperationalStrip.tsx`,
  `components/LiveBeat.tsx`, `components/LatestEpisodeCard.tsx`, and
  `components/CorrectionsList.tsx` into the chassis.
- Lift `lib/live.ts` (the React hooks; pairs with `<LiveBeat>`).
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
