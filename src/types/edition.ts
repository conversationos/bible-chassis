/**
 * Edition schema — the contract every signed Edition JSON conforms to.
 *
 * VOCABULARY (note for engineers / contributors)
 *
 * What this file calls an *Edition* used to be called an *Issue* in
 * the legacy single-show MiTL chassis (Editions 1.4 — 1.4.3). The
 * conceptual problem with "Issue" is that it reads as periodical /
 * episodic — like a magazine that publishes a new edition each week.
 * A Show Bible isn't that. It's a STANDING DESCRIPTION OF A SHOW that
 * gets refined as we learn more. Episodes are the daily produced
 * thing. The Edition is the standards document for what the show is,
 * versioned because it gets refined.
 *
 * BYTE-PATH STABILITY
 *
 * For customers with pre-chassis publishing history (MiTL only at
 * Phase 5 launch), the on-disk path for some editions is intentionally
 * preserved at `data/issues/<v>.json` even after the rename. Sigstore
 * signatures already minted before the rename are in Rekor with
 * SHA-256 hashes computed over bytes whose canonical home is that
 * directory; renaming would not invalidate the cryptography but would
 * break the verifier instructions cited in `/integrity` and the
 * verifier shell script published to the world. Path stability is
 * part of the trust statement. The directory stays for those
 * customers. New customers default to `data/editions/`.
 *
 * SCHEMA EVOLUTION
 *
 * Editions 1.4 — 1.4.3 carry a top-level field named `issue`.
 * Editions 1.4.4 and later use the field name `edition`. The loader
 * (`loadEditions` in src/build/load-editions.ts) accepts either so
 * historical editions stay re-renderable. The `previousValue` /
 * `correctedValue` fields on Correction entries also use older
 * terminology in older editions — honest artifacts of when those
 * editions were signed. The chassis does not rewrite them.
 */

/**
 * A line of identity for the show this edition documents. Most of
 * these are display values — they appear in the rendered header of
 * the Reader. They are intentionally separate from the customer-level
 * `BrandConfig` because the brand can be refined edition-to-edition
 * (e.g. updating the tagline) while the customer-level config is
 * stable for the chassis-rendered surface (header tags, OG defaults).
 */
export interface EditionShow {
  /** Stable slug. Matches `CustomerConfig.slug`. */
  slug: string

  /** Show name as it should appear in this edition's body. */
  name: string

  /** Full display title (host names spelled out). */
  fullTitle: string

  /** One-line description for this edition. */
  tagline: string

  /** When the show was established. Free-form display string. */
  established: string

  /** City the show is produced in. */
  city: string

  /** Season label. e.g. "Season Three". */
  season: string

  /** Public-facing schedule string. e.g. "M–F · 8:00am ET". */
  schedule: string

  /** Runtime per episode as displayed. e.g. "120 min". */
  runtime: string

  /** Format descriptor. e.g. "Live conversation". */
  format: string

  /** Production address or studio location, as displayed. */
  address: string
}

export interface PullQuote {
  quote: string
  attribution: string
  /** Optional asset key for a backdrop plate. */
  plate?: string
}

export interface VocabEntry {
  term: string
  definition: string
}

export interface Rules {
  languagePolicy?: { rating: string; stance: string }
  energyAndStyle?: {
    voice: string
    energy: string
    production: string
  }
  sensitiveTerritory?: string
}

export interface RunningGag {
  name: string
  description: string
}

export interface CastMember {
  slug: string
  name: string
  role: string
  type: 'host' | 'guest' | 'ai'
  status?: 'retired' | 'active'
  /** Asset key for the cast portrait. Resolved by `resolveAsset()`. */
  portrait: string
}

export interface Milestone {
  year: string
  date: string
  title: string
  description: string
  /** Optional asset key for an era plate / backdrop image. */
  plate?: string
}

export interface PreviousName {
  name: string
  period: string
  reason: string
}

/**
 * A Section is one numbered block of the Reader. The Reader walks
 * the array in order. Each Section has a stable `id` for in-page
 * anchors and a one-line `kicker` rendered above the title.
 *
 * Different sections populate different optional fields — narrative
 * sections use `paragraphs` + `pullQuotes`; rules sections use
 * `rules`; cast sections use `members`; origin sections use
 * `milestones` + `incitingIncident`, etc. The Reader detects which
 * shape is present and renders accordingly.
 */
export interface Section {
  num: string
  id: string
  title: string
  kicker: string
  body?: string
  highlights?: ReadonlyArray<string>
  paragraphs?: ReadonlyArray<string>
  pullQuotes?: ReadonlyArray<PullQuote>
  catchphrases?: ReadonlyArray<string>
  rules?: Rules
  runningGags?: ReadonlyArray<RunningGag>
  vocabulary?: Readonly<Record<string, ReadonlyArray<VocabEntry>>>
  members?: ReadonlyArray<CastMember>
  founding?: string
  incitingIncident?: string
  incitingBackdrop?: string
  milestones?: ReadonlyArray<Milestone>
  previouslyKnownAs?: ReadonlyArray<PreviousName>
}

/**
 * A Correction names a specific change against a previous edition.
 *
 * The publisher-of-record discipline: we do not silently revise. A
 * change to a published claim is recorded as a Correction on the
 * new Edition, the previous Edition stays in the archive unchanged,
 * and both remain cryptographically signed.
 *
 * The `correctsIssue` field name is historical (kept stable across
 * already-signed editions) but semantically means "the prior Edition
 * this correction targets." Future schema versions could rename it
 * to `correctsEdition`; doing so would force a re-sign of historical
 * editions, which violates the no-silent-revision policy. The field
 * name stays.
 */
export interface Correction {
  /** Version this correction is against. */
  correctsIssue: string

  /** Dot-path of the corrected field. e.g. "show.schedule". */
  field: string

  /** What the prior Edition said. */
  previousValue: string

  /** What this Edition says now. */
  correctedValue: string

  /** Plain-English explanation of why the correction is being filed. */
  note: string

  /** ISO date the correction was made. */
  correctedAt: string
}

/**
 * The canonical Edition shape. Raw JSON may have either an `edition`
 * field (1.4.4+) or an `issue` field (1.4 — 1.4.3); the loader
 * normalizes both into this shape.
 */
export interface Edition {
  /** Edition version string. Always populated by the loader. */
  edition: string

  /** Display label. e.g. "Canonical Edition". */
  editionLabel: string

  show: EditionShow

  /** ISO timestamp the Edition was published. */
  publishedAt: string

  /** ISO date of the last revision. */
  lastRevised: string

  /** The previous Edition this one supersedes, if any. */
  supersedes?: string

  corrections?: ReadonlyArray<Correction>

  sections: ReadonlyArray<Section>
}

/**
 * The raw JSON shape on disk. May lack either `edition` (legacy 1.4
 * — 1.4.3) or `issue` (1.4.4+). Tolerant on input; the loader
 * normalizes.
 */
export interface RawEdition {
  edition?: string
  issue?: string
  editionLabel?: string
  show: EditionShow
  publishedAt: string
  lastRevised: string
  supersedes?: string
  corrections?: ReadonlyArray<Correction>
  sections: ReadonlyArray<Section>
}

/**
 * Normalize a raw Edition JSON to the canonical shape.
 *
 * Pure function, exported so build-time loaders and tests can use it.
 * Lives in the types module rather than a separate normalize module
 * because the rules for normalization are part of the schema contract.
 *
 * Strategy:
 *  - If raw has both `edition` and `issue`, the one matching /^\d+(\.\d+)+$/
 *    wins as the version. The other (if present) is treated as the label.
 *  - If only one of them looks like a version, use it.
 *  - If `edition` is a label (legacy 1.4 — 1.4.3 shape) and `issue` is the
 *    version, use `issue` as version and `edition` as label.
 *  - Throw if neither looks like a version (malformed Edition JSON).
 */
export function normalizeEdition(raw: RawEdition): Edition {
  const versionLike = (v?: string): boolean =>
    !!v && /^\d+(?:\.\d+)+$/.test(v)

  let version: string
  let label: string

  if (versionLike(raw.edition)) {
    version = raw.edition as string
    label = raw.editionLabel || 'Canonical Edition'
  } else if (versionLike(raw.issue)) {
    version = raw.issue as string
    label = raw.edition || raw.editionLabel || 'Canonical Edition'
  } else {
    throw new Error(
      `Edition raw JSON missing a version-shaped edition or issue field: ` +
        JSON.stringify({ edition: raw.edition, issue: raw.issue }),
    )
  }

  return {
    edition: version,
    editionLabel: label,
    show: raw.show,
    publishedAt: raw.publishedAt,
    lastRevised: raw.lastRevised,
    supersedes: raw.supersedes,
    corrections: raw.corrections,
    sections: raw.sections,
  }
}
