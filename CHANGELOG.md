# Changelog

All notable changes to `@conversationos/bible-chassis` are recorded
here. The format follows [Keep a Changelog](https://keepachangelog.com/)
and the project adheres to [Semantic Versioning](https://semver.org/).

## [1.1.0] — 2026-05-17

**Phase 5B adoption release.** Three additive `CustomerConfig`
extensions surfaced by the MiTL byte-for-byte verification pass.
No breaking changes; every 1.0.0 customer keeps working unchanged.

### Added in 1.1.0

- `DomainConfig.seoCanonical?: string` — optional SEO-canonical URL
  for dual-branded customers whose bible is mirrored on a network
  surface and want the network mount to be the SEO-canonical (i.e.
  the `<link rel="canonical">`, `og:url`, `og:image`, `twitter:image`
  target) while keeping their own domain as the human-facing URL
  (footer, integrity-page citations, JSON-LD `@id`). When unset,
  `canonical` covers both surfaces. MiTL sets this to
  `https://mornings.network/shows/mornings-in-the-lab/bible`.
- `IntegrityConfig.disclosures?: ReadonlyArray<IntegrityDisclosure>`
  — customer-specific disclosure sections rendered between
  "Editions on the record" and "The verifier script" on the
  `/integrity` page. Each entry is `{ title, body }` where `body`
  is rendered as HTML so customers can include inline links and
  `<code>` tags. Use this for retroactively-minted-edition
  disclosures, signing-identity migration notes, or any other
  customer-specific honesty statement that doesn't fit the
  chassis-default integrity scaffolding.
- `LegacyConfig.verifierScriptName?: string` — customer-specific
  verifier shell-script filename to cite on the integrity page.
  Defaults to `verify-edition.sh` (the chassis-native name). MiTL
  sets `verify-issue.sh` to keep its published `docs/PROVENANCE.md`
  citations and Rekor verifier instructions valid through the
  chassis migration. The filename is purely a citation; it does
  NOT change which commands the verifier runs.
- `seoCanonicalUrl(config, path)` and `seoCanonicalRoot(config)`
  helpers exported from `@conversationos/bible-chassis/build`.
  Customers compose SEO metadata via these (and human-facing
  surfaces via the existing `canonicalUrl` / `canonicalRoot`).
- 15 new tests across `test/canonical.test.ts` (9) and
  `test/integrity-page.test.tsx` (6). 102/102 tests passing.

### Backwards compatibility

- `1.0.0` consumers see no behavior change. All three new config
  fields are optional; chassis falls back to `1.0.0` behavior when
  they're unset.
- `1.0.0` consumers can adopt the new fields one at a time without
  re-signing any edition (none of these changes touch the signed-
  bytes layer).

### Why this release

A byte-for-byte verification of the MiTL chassis migration found
three real deltas against current production HTML that
`bible-chassis@1.0.0` couldn't express cleanly. Rather than
working around them in the MiTL consumer (which would force every
future MiTL Network customer to copy the same workarounds), the
platform-correct fix was to surface the underlying concepts in
`CustomerConfig`. The result: dual-branded customers, customer-
specific integrity disclosures, and pre-chassis verifier-script
names are all first-class chassis concepts now.

## [1.0.0] — 2026-05-17

**First stable release.** The chassis is functionally complete and
byte-stable for MiTL adoption. All Phase 5A goals delivered:

- The full rendering surface (Reader, OperationalStrip, LiveBeat,
  LatestEpisodeCard, CorrectionsList) is in place and driven by
  `CustomerConfig`.
- The full route layer (Home, Edition, Corrections, Integrity)
  is in place, each customer page a five-line wrapper around a
  chassis page component.
- The signing pipeline generator and bytes-mirror helper are in
  place; customers can spin up a new bible repo without touching
  YAML or signing CLI scripts.
- The byte-identical regression suite (this release) snapshots
  every signed MiTL Edition (1.4 through 1.5.1) rendered through
  the chassis. Subsequent PRs against the chassis must keep those
  snapshots green or update them deliberately.

MiTL adoption (Phase 5B) is now unblocked.

### Added in 1.0.0

- `test/fixtures/mitl/editions/*.json` — 7 MiTL Edition fixtures
  (1.4, 1.4.1, 1.4.2, 1.4.3, 1.4.4, 1.5.0, 1.5.1). Copied verbatim
  from `morningsinthelab/mornings-live/data/issues/`. These are
  read-only artifacts; the chassis never mutates them.
- `test/fixtures/mitl/customer-config.ts` — MiTL's `CustomerConfig`
  fixture, modeling what MiTL will declare once it adopts the
  chassis. Used by the regression suite to render fixtures.
- `test/regression/mitl-editions.test.tsx` — the byte-identical
  regression suite. Renders every MiTL Edition through the chassis
  Reader, runs structural assertions, and snapshots the resulting
  HTML. 8 tests, 7 snapshots.
- One-shot cross-repo verification at adoption time (not in CI):
  rendered Edition 1.5.1 through both the legacy mornings-live
  Reader and the chassis Reader; 15/15 structural elements match.

### What this release does NOT do

- It does not publish to public npm. Publishing is a deliberate
  one-time decision; the package becomes a stable external API the
  moment it lands on npm. We publish at adoption time (start of
  Phase 5B), not before.
- It does not migrate `mornings-live` onto the chassis. That is
  Phase 5B — the highest-risk step in the entire Phase 5 plan
  because it has to preserve byte-identity for
  `mornings.live/issues/<v>.json` URLs that are cited in already-
  signed Sigstore + Rekor entries.

## [0.4.0] — 2026-05-17

Pages + signing workflow lift. The chassis is now functionally
complete — a customer repo can be a five-line wrapper per route,
importing from `@conversationos/bible-chassis/pages` for the route
components and `@conversationos/bible-chassis/build` for the
signing workflow + bytes-mirror script. The only remaining 5A work
before 1.0.0 is the byte-identical regression suite that runs MiTL's
entire signed history through the chassis.

### Added

- `src/pages/ChassisHomePage.tsx` — the home route. Loads editions,
  picks current, renders OperationalStrip + Reader.
- `src/pages/ChassisEditionPage.tsx` — the `/edition/<version>`
  permalink route. Exports `buildEditionStaticParams(config)` for
  customer route files' `generateStaticParams`.
- `src/pages/ChassisCorrectionsPage.tsx` — the
  `/edition/<version>/corrections` route. Customer brand name
  interpolated into the policy copy.
- `src/pages/ChassisIntegrityPage.tsx` — the `/integrity` route.
  Heavily parameterized:
    * Brand name in lede + claims + "What is NOT attested"
    * GitHub repo URL in workflow citation + Provenance Policy link
    * Workflow filename in the OIDC subject example
    * Verifier commands point at `<canonical>/editions/<v>.json` (or
      `/issues/<v>.json` for legacy customers)
    * Editions table reads from `loadEditions(config)`
    * **Renders the signing-identity handoff timeline** when
      `config.signing.handoffEvents` is non-empty (customer
      transition history for press)
    * Optional `verifierScript` prop embeds the full shell script
- `src/pages/index.ts` — `@conversationos/bible-chassis/pages`
  subpath wired.
- `src/build/sign-edition-workflow.ts` — `signEditionWorkflow(config)`.
  Generates a deterministic GitHub Actions YAML workflow for signing
  editions with Sigstore + OpenTimestamps. Output is byte-identical
  for the same config (no timestamps, no nondeterminism). Switches
  between "issue" and "edition" terminology based on
  `config.signing.workflow` filename so legacy MiTL stays coherent.
- `src/build/sync-public-editions.ts` — `syncPublicEditions(config)`.
  Build-time bytes-mirror script. Copies signed proof siblings
  (`.json`, `.sha256`, `.sigstore`, `.ots`) from `editionsDir` to
  `public/editions/` (or `public/issues/` for legacy MiTL) using
  `copyFileSync` to preserve byte exactness. Throws if source dir
  missing; creates destination dir if missing.
- 18 NEW tests (79 total): 11 for the workflow generator (path,
  OIDC subject, branch override, editionsDir, legacy MiTL
  compatibility, determinism, pinned versions); 7 for the bytes-
  mirror (byte-exact copy, skip non-proofs, legacy path, source-
  missing throws).

### Skipped on purpose

- `app/legacy/page.tsx` is **NOT** lifted into the chassis. Its
  content is customer-specific (founder bio, company history). It
  stays in each customer's own app/ directory if they have a
  pre-chassis landing page to preserve.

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

### [1.0.0] — first stable release

- Byte-identical-output regression tests: re-render every existing
  MiTL Edition through the chassis and diff vs. today's mornings-live
  build.
- All types, components, pages, build helpers, and CLI commands
  fully stable and documented.
- MiTL is on the chassis in production at mornings.live.
- At least one second customer bible (Phase 5C pilot) is on the
  chassis in production.
