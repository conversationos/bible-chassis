/**
 * `CustomerConfig` — the per-customer parameterization contract.
 *
 * Every customer bible declares one of these. The chassis uses it to
 * render every page, generate the signing workflow, build the integrity
 * verifier, and produce the manifest the network mirror consumes.
 *
 * Everything that varies between customers lives here. Everything that
 * does NOT vary between customers lives in the chassis source. There
 * is no third category — if you find yourself wanting a customer-
 * specific code path inside the chassis, propose a new `CustomerConfig`
 * field instead.
 *
 * STABILITY
 *
 * The shape of `CustomerConfig` is part of the chassis public API.
 * Breaking changes bump the chassis major version. New optional fields
 * bump minor. Customers are expected to upgrade chassis minors freely
 * and audit majors.
 */

/**
 * Brand identity for the customer's bible. Drives the colophon, the
 * <head> title, the OG defaults, and any visual element that needs to
 * say "this is <show>".
 */
export interface BrandConfig {
  /** Conversational short name. e.g. "Mornings in the Lab". */
  readonly name: string

  /** Full display title. e.g. "Mornings in the Lab with Keith, Jon & Friends". */
  readonly fullTitle: string

  /** One-line description used in OG cards + the colophon. */
  readonly tagline: string

  /** Hex color string (e.g. "#ffd400"). Used by Reader accents. */
  readonly primaryColor: string

  /** Optional second accent. Falls back to primaryColor when omitted. */
  readonly accentColor?: string

  /**
   * Free-text colophon line. Replaces the hardcoded "Edited by Keith"
   * line in the legacy Reader. Rendered as plain text below the
   * publication metadata.
   *
   * e.g. "Edited by <hostName>. Built and published with
   * ConversationOS — the operating system for live shows."
   */
  readonly colophon: string
}

/**
 * Where the customer's bible lives in the world. Drives canonical URL
 * resolution, OG `og:url`, sitemap, and the manifest emitted for
 * network mirrors.
 */
export interface DomainConfig {
  /**
   * Customer's own canonical domain. e.g.
   * "https://mornings.live" or "https://bible.whatthetruck.live".
   *
   * This is the URL the bible cites itself at in user-facing copy:
   * footer "go to the bible" link, integrity-page hostname citations,
   * portability statements ("you can host this bible at...").
   *
   * If `seoCanonical` is NOT set, this URL is ALSO used as the SEO
   * canonical (i.e. emitted as `<link rel="canonical">`, `og:url`,
   * `og:image`, `twitter:image`). When `seoCanonical` IS set, that
   * field takes over for those SEO surfaces and `canonical` is used
   * only for the human-facing surfaces above.
   */
  readonly canonical: string

  /**
   * Optional SEO-canonical URL. Set when the bible is dual-branded:
   * served at `canonical` (the customer's own domain) AND mirrored on
   * a network mount, with the network mount as the SEO-canonical
   * surface that crawlers and share-cards should attribute authority
   * to.
   *
   * Example (MiTL):
   *   canonical    = "https://mornings.live"
   *   seoCanonical = "https://mornings.network/shows/mornings-in-the-lab/bible"
   *
   * When set, the chassis emits this URL for `<link rel="canonical">`,
   * `og:url`, `og:image`, `twitter:image`, and the `metadataBase`.
   * Press citations, footer link, JSON-LD @id, and integrity-page
   * hostname citations still use `canonical`.
   *
   * When unset, `canonical` is used for both human-facing surfaces
   * AND SEO surfaces (single-host customers).
   */
  readonly seoCanonical?: string

  /**
   * Optional Vercel-deployment URL the build artifact also resolves
   * at. The chassis uses this for the static-export `assetPrefix` so
   * proxied / mirrored deployments keep loading assets correctly.
   *
   * e.g. "https://mornings-in-the-lab-bible.vercel.app".
   *
   * When omitted, the canonical domain is used for assetPrefix too.
   */
  readonly buildArtifact?: string
}

/**
 * Network-mirror configuration. Only set on customers that participate
 * in a network (currently: MiTL Network customers). Drives the
 * `<link rel="related">` tag the chassis emits so the network surface
 * can pick up the bible link without re-hosting.
 */
export interface NetworkConfig {
  /** Display name of the network. e.g. "Mornings in the Lab Network". */
  readonly name: string

  /** Homepage URL of the network. e.g. "https://mornings.network". */
  readonly homepage: string

  /**
   * Path template on the network where this bible is mirrored. e.g.
   * "/shows/<slug>/bible". The chassis substitutes <slug>.
   */
  readonly mirrorPath: string
}

/**
 * Signing configuration. Drives the integrity verifier UI and the
 * generated `sign-edition.yml` workflow.
 */
export interface SigningConfig {
  /**
   * The GitHub repo that produces the signed bytes. Used by the
   * integrity verifier to construct the expected Sigstore OIDC subject
   * for an Edition.
   *
   * Format: "<org>/<repo>". e.g. "conversationos/mornings-in-the-lab-bible".
   *
   * For Option 1 (customer-owned) customers, this is the customer's
   * own GitHub org. For Option 2 (platform-managed) customers, this
   * is "conversationos/<slug>-bible".
   */
  readonly repo: string

  /**
   * The branch the signing workflow runs on. Defaults to "main".
   * Pinned here because the OIDC subject in Sigstore includes the
   * branch reference.
   */
  readonly branch?: string

  /**
   * The workflow filename. Defaults to "sign-edition.yml". Customizable
   * for customers transitioning from the legacy "sign-issue.yml" name.
   */
  readonly workflow?: string

  /**
   * If true, the customer's `/integrity` page documents a handoff
   * event in their signature chain (e.g. Option 2 → Option 1 transfer
   * or signing-identity rename). Renders an inline timeline panel
   * showing which OIDC subjects signed which editions.
   */
  readonly handoffEvents?: ReadonlyArray<SigningHandoffEvent>
}

/**
 * A documented change in signing identity. Recorded in the integrity
 * page to keep the chain of custody honest. Editions signed before
 * the event verify against the previous subject; editions on or after
 * verify against the new subject.
 */
export interface SigningHandoffEvent {
  /** ISO date the handoff happened. e.g. "2026-06-15". */
  readonly date: string

  /** The OIDC subject in use BEFORE this event. */
  readonly previousRepo: string

  /** The OIDC subject in use FROM this event forward. */
  readonly newRepo: string

  /**
   * Last Edition version signed under `previousRepo`. Editions with
   * version > this value are signed under `newRepo`.
   */
  readonly lastEditionUnderPrevious: string

  /**
   * Plain-language explanation of why the handoff happened. Rendered
   * verbatim on the integrity page.
   */
  readonly note: string
}

/**
 * Legacy compatibility flags. Set on customers with pre-chassis
 * publishing history that has signed-bytes path constraints. MiTL is
 * currently the only customer with any of these set.
 */
export interface LegacyConfig {
  /**
   * When true, the chassis serves `/issue/<v>` as an alias for
   * `/edition/<v>` (with a 301 redirect to the canonical edition URL).
   * MiTL only — editions 1.4 through 1.4.3 were originally published
   * at /issue/<v>.
   */
  readonly issueRoute?: boolean

  /**
   * When true, the chassis emits signed-byte mirrors at the legacy
   * path `/issues/<v>.json` (plural, no edition prefix). Required for
   * any customer whose Sigstore signatures cite that URL in their
   * verifier shell script.
   *
   * MiTL only. Editions 1.4 through 1.4.3 are in Rekor with hashes
   * pinned to `https://mornings.live/issues/<v>.json`. Renaming would
   * not invalidate the cryptography (sha256 doesn't care about paths)
   * but the verifier instructions point at that exact URL. Path
   * stability is part of the trust statement.
   */
  readonly publicIssuesPath?: boolean

  /**
   * Optional verifier script filename to cite in the integrity page
   * and download-instruction copy. Defaults to "verify-edition.sh"
   * (the chassis-native name).
   *
   * Set this when the customer has a pre-chassis published verifier
   * with a different filename that they've cited publicly. MiTL sets
   * "verify-issue.sh" because that's the filename in their published
   * `docs/PROVENANCE.md` and Rekor verifier instructions.
   *
   * The filename is purely a citation — it does NOT change which
   * commands the verifier runs, nor which bytes it verifies against.
   */
  readonly verifierScriptName?: string
}

/**
 * A plain-language disclosure block rendered on the `/integrity` page
 * between "Editions on the record" and "The verifier script".
 *
 * Use these for customer-specific honesty statements that don't fit
 * the chassis-default integrity copy. Common cases:
 *
 *   - Retroactively-minted editions (signature `iat` is later than the
 *     date the content covers; explain why and disclose timing).
 *   - Signing-identity migrations beyond the simple handoff event.
 *   - Provenance notes about embedded third-party content.
 *
 * Rendered verbatim. `body` is plain prose; use HTML sparingly (links
 * and inline code are the common cases). Both fields are typed as
 * strings; the chassis renders `body` via `dangerouslySetInnerHTML`
 * so customers control the markup precisely.
 */
export interface IntegrityDisclosure {
  /** Section heading. Plain text, no markup. */
  readonly title: string

  /** Section body. May contain inline HTML (paragraphs, links, code). */
  readonly body: string
}

/**
 * Integrity-page configuration. Controls customer-specific content
 * rendered around the chassis-default integrity scaffolding.
 */
export interface IntegrityConfig {
  /**
   * Customer-specific disclosure sections rendered between "Editions
   * on the record" and "The verifier script". One <section> per entry.
   * Order preserved.
   */
  readonly disclosures?: ReadonlyArray<IntegrityDisclosure>
}

/**
 * Where the OperationalStrip pulls its live-state and latest-episode
 * data from. Customer instances point at the ConversationOS public
 * API; exited customers can either point at their own preserved API
 * or omit this entirely to render the chassis without the strip.
 */
export interface LiveDataConfig {
  /**
   * Base URL of the public API serving live-state + latest-episode
   * for this customer's show. e.g. "https://app.conversationos.live".
   *
   * When omitted, the OperationalStrip self-suppresses (renders
   * nothing). This is the graceful-degradation path for customers
   * who exit the platform — the bible itself is unaffected; only
   * the live measurement band disappears.
   */
  readonly apiBase?: string

  /**
   * Customer's show slug as it appears in the public API. Used to
   * construct the live-state URL. e.g. "mornings-in-the-lab".
   */
  readonly slug: string
}

/**
 * The top-level customer configuration. Every chassis-rendered page
 * receives this; every chassis-generated workflow is parameterized
 * by this.
 */
export interface CustomerConfig {
  /**
   * Stable customer slug. Used in URLs, manifest, asset paths,
   * filenames. Must be lowercase-kebab. Once published, cannot
   * change (would invalidate citation URLs).
   */
  readonly slug: string

  /**
   * The Edition version currently published at the canonical root.
   * e.g. "1.5.1". The chassis loads this Edition for `/` and stamps
   * it as "current" in the manifest.
   *
   * Updated by editing this file in the customer's repo when a new
   * Edition ships. Old Editions remain reachable at their permalinks.
   */
  readonly currentEdition: string

  /**
   * Filesystem-relative path to the editions directory in the
   * customer's repo. Defaults to "data/editions". MiTL overrides
   * to "data/issues" for path-stability with its pre-chassis
   * signed history.
   */
  readonly editionsDir?: string

  readonly brand: BrandConfig
  readonly domain: DomainConfig
  readonly signing: SigningConfig
  readonly live: LiveDataConfig

  /** Optional. Only set on customers participating in a network. */
  readonly network?: NetworkConfig

  /** Optional. Only set on customers with pre-chassis URL legacy. */
  readonly legacy?: LegacyConfig

  /** Optional. Customer-specific integrity-page content. */
  readonly integrity?: IntegrityConfig
}
