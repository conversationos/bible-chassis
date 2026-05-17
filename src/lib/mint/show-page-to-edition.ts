/**
 * Phase 2b/2c: Show Page → Edition mapper.
 *
 * One canonical truth lives in the operator-side Show Page (the
 * Show System of Record stored in conversationos). An Edition is a
 * point-in-time, cryptographically-signed SNAPSHOT of that Show
 * Page — the "publisher of record" artifact.
 *
 * This module is the pure deterministic function that converts the
 * Show Page document into the canonical Edition JSON shape that
 * ships in data/issues/*.json.
 *
 * PHASE 2b vs 2c
 *
 * - 2b: the show block (top-of-Edition metadata: name, schedule,
 *       runtime, etc.) is composed from Show Page identity/format/
 *       history. Sections are copied forward verbatim from the
 *       previous Edition.
 * - 2c: sections are also COMPOSED from Show Page fields when the
 *       Show Page carries enough content. Each section composer
 *       returns null to signal copy-forward fallback, so shows
 *       migrate incrementally (4 sections compose + 1 falls back
 *       is a valid intermediate state).
 *
 * DESIGN CONSTRAINTS
 *
 * - Pure. No I/O, no clock, no network. All inputs are arguments.
 *   This is what lets the CLI and the conversationos endpoint call
 *   the same function and get identical bytes.
 * - No editorial logic in the mapper. The composers READ from Show
 *   Page; the operator decides what's IN the Show Page. The mapper
 *   makes ZERO decisions about what counts as the right content.
 * - Composers are deterministic. Same Show Page → same Section bytes.
 *
 * The CLI (scripts/mint-edition.ts) and the conversationos endpoint
 * (POST /api/shows/:id/mint-edition) both call mintEdition. The
 * mapper itself is duplicated in conversationos shared/mint-edition.ts;
 * the two MUST produce byte-identical output for the same inputs.
 * Parity is pinned by show-page-to-edition.test.ts.
 *
 * The PR, when merged to main, triggers sign-issue.yml. That part
 * is intentionally NOT inside this function — signing is a side
 * effect of merging to main, not of running the mapper.
 */

import type {
  CastMember,
  Correction,
  Edition,
  EditionShow,
  Milestone,
  PreviousName,
  PullQuote,
  RunningGag,
  Rules,
  Section,
  VocabEntry,
} from '../../types/edition.js'

// ─── Show Page input contract ──────────────────────────────────────
//
// We intentionally type ONLY the fields this mapper reads. The Show
// Page document has many more fields; the mapper does not care.
// The operator-side Zod schema is the authoritative validator;
// this module is downstream of that.
export type ShowPageInput = {
  identity: {
    slug: string;
    name: string;            // full title with hosts
    editorialName: string;   // headline form, without hosts
    hostLine: string;        // "Keith, Jon & Friends"
    city: string;            // "Winnipeg, Manitoba"
    publicUrl: string;       // "https://mornings.live"
    editionLabel?: string;   // "Edition 1.4.4" — info-only, not the next one
    tagline?: string;        // currently unused by Edition show block
  };
  format: {
    formatDescription: string;
    airDays: string[];
    liveStartTime: string;
    runtimeVariant?: string;
  };
  history: {
    establishedAt: string;
    // v1.6 — read by composeOrigin
    foundingStory?:     string;
    incitingIncident?:  string;
    incitingBackdrop?:  string;
    milestones?:        Array<{ date: string; title: string; description: string; episodeRef?: string; plate?: string }>;
    originalNames?:     Array<{ name: string; period: string; reason: string }>;
  };
  // v1.6 — the cluster of Show Page fields the section composers read.
  about?: {
    longDescription?: string;
    whyItExists?:     string;
    highlights?:      string[];
  };
  voice?: {
    catchphrases?:        Array<{ phrase: string; originEpisodeRef?: string; deploymentRule?: string }>;
    runningGags?:         Array<{ gag: string; originEpisodeRef?: string; deploymentRule?: string }>;
    sensitiveTerritory?:  string;
    showEnergyProfile?: { voiceStyle?: string; energy?: string; productionPhilosophy?: string };
    profanityPolicy?: { rating?: string; stance?: string };
  };
  glossary?: Array<{ term: string; definition: string; group?: string }>;
  publicStory?: {
    pullQuotes?: Array<{ quote: string; author: string; source?: string; date?: string; plate?: string }>;
  };
  cast?: Array<{ slug: string; name: string; role: string; type: "host" | "cohost" | "character"; kind?: "guest" | "ai"; status?: "active" | "recurring" | "retired"; image?: { url?: string } }>;
};

// ─── Overrides — operator-supplied editorial inputs ────────────────
//
// Things the Show Page does not (yet) carry, but a freshly-minted
// Edition needs.
export type MintOverrides = {
  /** The version string for the NEW edition, e.g. "1.4.5". */
  edition: string;
  /** Display label, defaults to "Canonical Edition". */
  editionLabel?: string;
  /** Season string, e.g. "Season Three". Not in Show Page today. */
  season: string;
  /** ISO timestamp for publishedAt. */
  publishedAt: string;
  /** ISO date for lastRevised. */
  lastRevised: string;
  /** Previous edition version this one supersedes. */
  supersedes: string;
  /** Corrections filed against prior editions. May be empty. */
  corrections?: Correction[];
};

export type MintEditionArgs = {
  showPage: ShowPageInput;
  /** The previous canonical Edition. Sections are copied verbatim. */
  previousEdition: Edition;
  overrides: MintOverrides;
};

// ─── Pure derivers ─────────────────────────────────────────────────

const DAY_ORDER: Record<string, number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

const DAY_SHORT: Record<string, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

/**
 * Format the airDays array into the schedule string used in
 * Editions, e.g. "Mon–Fri · 8:00 AM ET".
 *
 * If airDays form a contiguous range we collapse with an en-dash,
 * otherwise we list them comma-separated.
 */
export function formatSchedule(airDays: string[], liveStartTime: string): string {
  if (!airDays || airDays.length === 0) {
    throw new Error("formatSchedule: airDays is empty");
  }
  const normalized = airDays
    .map((d) => d.toLowerCase())
    .filter((d) => d in DAY_ORDER)
    .sort((a, b) => DAY_ORDER[a]! - DAY_ORDER[b]!);
  if (normalized.length !== airDays.length) {
    throw new Error(
      `formatSchedule: unknown day in airDays: ${JSON.stringify(airDays)}`,
    );
  }

  // Contiguous range check
  const indices = normalized.map((d) => DAY_ORDER[d]!);
  const isContiguous =
    indices.length > 1 &&
    indices.every((n, i) => i === 0 || n === indices[i - 1]! + 1);

  let dayPart: string;
  if (isContiguous) {
    dayPart = `${DAY_SHORT[normalized[0]!]}–${DAY_SHORT[normalized[normalized.length - 1]!]}`;
  } else if (normalized.length === 1) {
    dayPart = DAY_SHORT[normalized[0]!]!;
  } else {
    dayPart = normalized.map((d) => DAY_SHORT[d]!).join(", ");
  }

  return `${dayPart} · ${formatTimeET(liveStartTime)}`;
}

/**
 * Convert "08:00" (24h) to "8:00 AM ET". We do not localize —
 * the Edition convention is to print times in ET. The Show Page
 * stores the time as 24h local-to-ET.
 */
export function formatTimeET(time24h: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time24h);
  if (!m) throw new Error(`formatTimeET: bad time ${JSON.stringify(time24h)}`);
  const h = parseInt(m[1]!, 10);
  const mm = m[2]!;
  if (h < 0 || h > 23) throw new Error(`formatTimeET: hour out of range ${h}`);
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${mm} ${ampm} ET`;
}

/** Strip the protocol from a public URL: "https://mornings.live" → "mornings.live". */
export function deriveAddress(publicUrl: string): string {
  return publicUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

/** Derive the tagline form used in the Edition show-block. */
export function deriveTagline(hostLine: string): string {
  return `with ${hostLine}`;
}

/** Derive the runtime string from a numeric runtime variant. */
export function deriveRuntime(runtimeVariant: string | undefined): string {
  if (!runtimeVariant || !/^\d+$/.test(runtimeVariant)) {
    throw new Error(
      `deriveRuntime: runtimeVariant must be a numeric string, got ${JSON.stringify(runtimeVariant)}`,
    );
  }
  return `${runtimeVariant} minutes`;
}

// ─── Section composition (Phase 2c) ────────────────────────────
//
// The Edition's sections array is built by walking the chassis (the
// static list of `{num, id, title, kicker}` rows that defines the
// MiTL-shaped Edition) and asking each composer to produce a Section
// from the Show Page. A composer returns `null` to signal "I don't
// have enough content; fall back to the previous Edition's section
// with this id". This is per-section: 4 of 5 sections can compose
// fine while 1 falls back, letting shows migrate incrementally.
//
// MUST stay byte-identical to conversationos shared/mint-edition.ts.
// The contract test in this directory pins the parity.

type Composer = (showPage: ShowPageInput) => Section | null;

const CHASSIS: Array<{ num: string; id: string; title: string; kicker: string; compose: Composer }> = [
  { num: "01", id: "the-show",      title: "The Show",      kicker: "What this is. In one breath.",                                                     compose: composeTheShow },
  { num: "02", id: "why-it-exists", title: "Why It Exists", kicker: "The problem. The thesis. The promise.",                                            compose: composeWhyItExists },
  { num: "03", id: "the-voice",     title: "The Voice",     kicker: "How the show actually sounds \u2014 phrasing, energy, and language rules.",        compose: composeTheVoice },
  { num: "08", id: "the-cast",      title: "The Cast",      kicker: "The voices in the room \u2014 human and digital.",                                  compose: composeTheCast },
  { num: "12", id: "origin",        title: "Origin",        kicker: "Where the show came from. What started it. Who it has been.",                      compose: composeOrigin },
];

function composeTheShow(showPage: ShowPageInput): Section | null {
  const body = showPage.about?.longDescription?.trim();
  const highlights = showPage.about?.highlights ?? [];
  if (!body) return null;
  return {
    num: "01", id: "the-show", title: "The Show",
    kicker: "What this is. In one breath.",
    body,
    highlights,
  };
}

function composeWhyItExists(showPage: ShowPageInput): Section | null {
  const raw = showPage.about?.whyItExists?.trim();
  if (!raw) return null;
  const paragraphs = raw
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (paragraphs.length === 0) return null;
  return {
    num: "02", id: "why-it-exists", title: "Why It Exists",
    kicker: "The problem. The thesis. The promise.",
    paragraphs,
  };
}

function composeTheVoice(showPage: ShowPageInput): Section | null {
  const voice = showPage.voice;
  const pullQuotesSrc = showPage.publicStory?.pullQuotes ?? [];
  const glossarySrc = showPage.glossary ?? [];

  const catchphraseStrings = (voice?.catchphrases ?? [])
    .map((c) => c.phrase?.trim())
    .filter((s): s is string => Boolean(s));
  const runningGagsOut: RunningGag[] = (voice?.runningGags ?? [])
    .map((g) => ({ name: (g.gag ?? "").trim(), description: (g.deploymentRule ?? "").trim() }))
    .filter((g) => g.name.length > 0);
  const pullQuotesOut: PullQuote[] = pullQuotesSrc
    .map((q) => {
      const out: PullQuote = {
        quote: (q.quote ?? "").trim(),
        attribution: composeAttribution(q.author, q.source),
      };
      if (q.plate) out.plate = q.plate;
      return out;
    })
    .filter((q) => q.quote.length > 0);

  const vocabulary: Record<string, VocabEntry[]> = groupGlossary(glossarySrc);

  const energyAndStyle = voice?.showEnergyProfile && (
    voice.showEnergyProfile.voiceStyle ||
    voice.showEnergyProfile.energy ||
    voice.showEnergyProfile.productionPhilosophy
  ) ? {
    voice:      voice.showEnergyProfile.voiceStyle ?? "",
    energy:     voice.showEnergyProfile.energy ?? "",
    production: voice.showEnergyProfile.productionPhilosophy ?? "",
  } : undefined;

  const languagePolicy = voice?.profanityPolicy && (
    voice.profanityPolicy.rating || voice.profanityPolicy.stance
  ) ? {
    rating: voice.profanityPolicy.rating ?? "",
    stance: voice.profanityPolicy.stance ?? "",
  } : undefined;

  let rules: Rules | undefined;
  if (languagePolicy || energyAndStyle || voice?.sensitiveTerritory) {
    rules = {};
    if (languagePolicy)            rules.languagePolicy     = languagePolicy;
    if (energyAndStyle)            rules.energyAndStyle     = energyAndStyle;
    if (voice?.sensitiveTerritory) rules.sensitiveTerritory = voice.sensitiveTerritory;
  }

  const anyContent =
    pullQuotesOut.length > 0 ||
    catchphraseStrings.length > 0 ||
    runningGagsOut.length > 0 ||
    Object.keys(vocabulary).length > 0 ||
    rules !== undefined;
  if (!anyContent) return null;

  const out: Section = {
    num: "03", id: "the-voice", title: "The Voice",
    kicker: "How the show actually sounds \u2014 phrasing, energy, and language rules.",
  };
  if (pullQuotesOut.length > 0)           out.pullQuotes   = pullQuotesOut;
  if (catchphraseStrings.length > 0)      out.catchphrases = catchphraseStrings;
  if (rules)                              out.rules        = rules;
  if (runningGagsOut.length > 0)          out.runningGags  = runningGagsOut;
  if (Object.keys(vocabulary).length > 0) out.vocabulary   = vocabulary;
  return out;
}

function composeTheCast(showPage: ShowPageInput): Section | null {
  const cast = showPage.cast ?? [];
  if (cast.length === 0) return null;
  const members: CastMember[] = cast.map((m) => {
    let editionType: "host" | "guest" | "ai";
    if (m.type === "host" || m.type === "cohost") editionType = "host";
    else editionType = m.kind === "ai" ? "ai" : "guest";
    const out: CastMember = {
      slug:     m.slug,
      name:     m.name,
      role:     m.role,
      type:     editionType,
      portrait: m.image?.url ?? "",
    };
    if (m.status === "retired") out.status = "retired";
    return out;
  });
  return {
    num: "08", id: "the-cast", title: "The Cast",
    kicker: "The voices in the room \u2014 human and digital.",
    members,
  };
}

function composeOrigin(showPage: ShowPageInput): Section | null {
  const h = showPage.history;
  const founding         = h.foundingStory?.trim();
  const incitingIncident = h.incitingIncident?.trim();
  const incitingBackdrop = h.incitingBackdrop?.trim();
  const milestonesSrc    = h.milestones ?? [];
  const originalNamesSrc: PreviousName[] = h.originalNames ?? [];

  if (!founding && !incitingIncident && milestonesSrc.length === 0 && originalNamesSrc.length === 0) {
    return null;
  }

  const milestones: Milestone[] = milestonesSrc.map((m) => {
    const year = deriveYear(m.date);
    const out: Milestone = {
      year,
      date:        m.date,
      title:       m.title,
      description: m.description,
    };
    if (m.plate) out.plate = m.plate;
    return out;
  });

  const out: Section = {
    num: "12", id: "origin", title: "Origin",
    kicker: "Where the show came from. What started it. Who it has been.",
  };
  if (founding)                       out.founding          = founding;
  if (incitingIncident)                out.incitingIncident  = incitingIncident;
  if (incitingBackdrop)                out.incitingBackdrop  = incitingBackdrop;
  if (milestones.length > 0)           out.milestones        = milestones;
  if (originalNamesSrc.length > 0)     out.previouslyKnownAs = originalNamesSrc;
  return out;
}

function composeAttribution(author?: string, source?: string): string {
  const a = (author ?? "").trim();
  const s = (source ?? "").trim();
  if (a && s) return `${a}, ${s}`;
  return a || s;
}

function groupGlossary(
  entries: Array<{ term: string; definition: string; group?: string }>,
): Record<string, VocabEntry[]> {
  const groups: Record<string, VocabEntry[]> = {};
  for (const e of entries) {
    const key = (e.group ?? "").trim();
    if (!key) continue;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ term: e.term, definition: e.definition });
  }
  return groups;
}

function deriveYear(date: string): string {
  const m = /\b(19|20)\d{2}\b/.exec(date);
  return m ? m[0] : "";
}

/**
 * Compose Edition sections from the canonical Show Page.
 *
 * Every section is produced by its chassis row's composer reading
 * Show Page fields. A composer that lacks content returns null, in
 * which case the section is omitted from the Edition entirely.
 *
 * Prior to Edition 1.5.0 this function carried a copy-forward
 * fallback that pulled a missing section from the previous Edition.
 * That fallback was removed once 1.5.0 minted with every section
 * composed from the Show Page (zero fallbacks used) — keeping it
 * would have left the canonical Show Page silently bypassed for
 * sections still backed by stale Edition bytes. The Show Page is
 * now the sole system of record for Edition section content.
 *
 * `previousEdition` is no longer read by this function. It is kept
 * in the signature so the mapper API stays stable; future callers
 * that don't have a previous Edition (e.g. first-ever mint) may
 * pass an empty Edition.
 */
export function composeSections(
  showPage: ShowPageInput,
  _previousEdition: Edition,
): Section[] {
  const out: Section[] = [];
  for (const row of CHASSIS) {
    const composed = row.compose(showPage);
    if (composed) out.push(composed);
  }
  return out;
}

// ─── The mapper ──────────────────────────────────────────────────

export function mintEdition(args: MintEditionArgs): Edition {
  const { showPage, previousEdition, overrides } = args;

  // Validate overrides.edition is version-shaped.
  if (!/^\d+(?:\.\d+)+$/.test(overrides.edition)) {
    throw new Error(
      `mintEdition: overrides.edition must be version-shaped, got ${JSON.stringify(overrides.edition)}`,
    );
  }
  if (overrides.edition === overrides.supersedes) {
    throw new Error(
      `mintEdition: overrides.edition must differ from overrides.supersedes (${overrides.edition})`,
    );
  }

  const show: EditionShow = {
    slug: showPage.identity.slug,
    name: showPage.identity.editorialName,
    fullTitle: showPage.identity.name,
    tagline: deriveTagline(showPage.identity.hostLine),
    established: showPage.history.establishedAt,
    city: showPage.identity.city,
    season: overrides.season,
    schedule: formatSchedule(showPage.format.airDays, showPage.format.liveStartTime),
    runtime: deriveRuntime(showPage.format.runtimeVariant),
    format: showPage.format.formatDescription,
    address: deriveAddress(showPage.identity.publicUrl),
  };

  // Sections are composed from Show Page fields. Each composer
  // returns null when it lacks content; that section is omitted
  // from the Edition. The Show Page is the canonical system of
  // record — there is no copy-forward fallback to a previous
  // Edition. If a section should appear, the Show Page must carry
  // its source fields.
  const sections: Section[] = composeSections(showPage, previousEdition);

  const edition: Edition = {
    edition: overrides.edition,
    editionLabel: overrides.editionLabel ?? "Canonical Edition",
    show,
    publishedAt: overrides.publishedAt,
    lastRevised: overrides.lastRevised,
    supersedes: overrides.supersedes,
    corrections: overrides.corrections ?? [],
    sections,
  };

  return edition;
}

/**
 * Serialize a minted Edition to the on-disk JSON byte form used in
 * data/issues/<v>.json. The `$schema` header is prepended to match
 * the existing convention so older Editions and new Editions look
 * byte-identical in structure.
 *
 * We use 2-space indentation and a trailing newline — matching the
 * existing files exactly. Any change here is byte-visible to the
 * Rekor chain on the new Edition (not retroactively to old ones).
 */
export function serializeEdition(edition: Edition): string {
  const withSchema = {
    $schema: "../../lib/schema.ts#IssueSchema",
    edition: edition.edition,
    editionLabel: edition.editionLabel,
    show: edition.show,
    publishedAt: edition.publishedAt,
    lastRevised: edition.lastRevised,
    ...(edition.supersedes !== undefined ? { supersedes: edition.supersedes } : {}),
    ...(edition.corrections !== undefined ? { corrections: edition.corrections } : {}),
    sections: edition.sections,
  };
  return JSON.stringify(withSchema, null, 2) + "\n";
}
