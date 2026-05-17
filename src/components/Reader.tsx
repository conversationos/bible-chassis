/**
 * Reader — renders a canonical Edition of a customer's bible.
 *
 * Public-mode only. No auth, no edit affordances, no operational chrome.
 * Reads from a frozen Edition JSON. Renders sections in order via
 * a small per-section dispatch (currently: The Show, Why It Exists,
 * The Voice, The Cast, Origin — the Tier-1 set that ships with the
 * chassis).
 *
 * MULTI-CUSTOMER
 *
 * The legacy MiTL Reader hardcoded the show name, host line, tagline,
 * colophon body, and footer URL. The chassis version takes a
 * `config: CustomerConfig` prop and pulls each of those from there:
 *
 *   - Show name + host line       → config.brand.fullTitle
 *   - Cover tagline               → config.brand.tagline
 *   - Colophon body               → config.brand.colophon
 *   - Footer link to canonical    → config.domain.canonical
 *   - Asset prefix resolution     → config.domain.buildArtifact
 *
 * The cover image filename is taken from a new optional `coverImagePath`
 * Reader prop (so customers can compute it however they want from the
 * Edition number / season / etc). When omitted, the Reader skips the
 * cover background image and falls back to a flat colored cover —
 * graceful degradation for customers without a per-edition cover asset.
 */

import type { CustomerConfig } from '../types/customer-config.js'
import type { Edition, Section } from '../types/edition.js'
import type { EditionProvenance } from '../lib/integrity.js'
import { shortDigest } from '../lib/integrity.js'
import { asset } from '../lib/asset.js'
import { canonicalUrl } from '../lib/canonical.js'

/* ─── Section renderers ─────────────────────────────────────────────── */

/* ─── Reader props ──────────────────────────────────────────────────── */

export type ReaderProps = {
  /** Customer chassis config. Drives brand strings, canonical URL,
   *  and asset path resolution. */
  config: CustomerConfig;
  /** The Edition to render. */
  edition: Edition;
  /** Build-time provenance for this Edition. Null when proofs have
   *  not been generated yet (the small window between an Edition
   *  landing on main and the signing workflow committing proofs
   *  back). */
  provenance?: EditionProvenance | null;
  /** Optional asset path for the cover background image. When
   *  omitted, the cover renders without a background image (graceful
   *  fallback for customers without a per-edition cover asset).
   *  Path is resolved through asset(config, path). */
  coverImagePath?: string;
};

function TheShow({ s }: { s: Section; config: CustomerConfig }) {
  return (
    <>
      {s.body && <div className="prose"><p>{s.body}</p></div>}
      {s.highlights?.map((h, i) => (
        <span key={i} className="highlight">{h}</span>
      ))}
    </>
  );
}

function WhyItExists({ s }: { s: Section; config: CustomerConfig }) {
  return (
    <div className="prose">
      {s.paragraphs?.map((p, i) => <p key={i}>{p}</p>)}
    </div>
  );
}

function TheVoice({ s, config }: { s: Section; config: CustomerConfig }) {
  const pq = s.pullQuotes ?? [];
  const cp = s.catchphrases ?? [];
  const rules = s.rules;
  const gags = s.runningGags ?? [];
  const vocab = s.vocabulary;

  // Sensitive Territory: split canonical (1) (2) (3) markers into a list
  const parseZones = (text: string) => {
    const parts = text.split(/\s*\((\d+)\)\s*/);
    const preamble = parts[0]?.trim();
    const items: string[] = [];
    for (let k = 1; k < parts.length; k += 2) {
      const body = parts[k + 1]?.trim();
      if (body) items.push(body);
    }
    return { preamble, items };
  };

  const zones = rules?.sensitiveTerritory ? parseZones(rules.sensitiveTerritory) : null;

  const vocabKickers: Record<string, string> = {
    People: "The cast and recurring voices.",
    Segments: "Named live mechanics and recurring blocks.",
    Concepts: "Show-defined ideas the audience inherits.",
    Frameworks: "Named external frameworks the show borrows.",
  };

  return (
    <>
      {pq.length > 0 && (
        <div className="pullquotes">
          {pq.map((q, i) => {
            const id = String(i + 1).padStart(2, "0");
            return (
              <figure
                key={i}
                className="pullquote"
                data-plate={id}
                style={q.plate ? ({ "--plate": `url("${asset(config, q.plate)}")` } as React.CSSProperties) : undefined}
              >
                <blockquote className="pullquote__quote">“{q.quote}”</blockquote>
                <figcaption className="pullquote__attr">— {q.attribution}</figcaption>
              </figure>
            );
          })}
        </div>
      )}

      {pq.length > 0 && cp.length > 0 && <div className="asterism" aria-hidden="true" />}

      {cp.length > 0 && (
        <div className="wall">
          <header className="wall__header">
            <h3 className="wall__title">Phrases &amp; Catchphrases</h3>
            <p className="wall__kicker">
              The lines that recur — sign-offs, audience addresses, in-jokes the show wears like a uniform.
            </p>
            <span className="wall__count">{cp.length}</span>
          </header>
          <ul className="wall__list">
            {cp.map((c, i) => <li key={i} className="wall__item">“{c}”</li>)}
          </ul>
        </div>
      )}

      {rules && (
        <>
          <div className="asterism" aria-hidden="true" />
          <div className="rules-grid">
            {rules.languagePolicy && (
              <div className="rules-card">
                <header className="rules-card__header">
                  <h4 className="rules-card__title">Language Policy</h4>
                  <p className="rules-card__kicker">What ships and what gets cut.</p>
                </header>
                <span className="rules-card__chip">{rules.languagePolicy.rating}-rated</span>
                <p>{rules.languagePolicy.stance}</p>
              </div>
            )}
            {rules.energyAndStyle && (
              <div className="rules-card">
                <header className="rules-card__header">
                  <h4 className="rules-card__title">Energy &amp; Style</h4>
                  <p className="rules-card__kicker">How the show actually sounds, beat by beat.</p>
                </header>
                <dl>
                  <dt>Voice</dt><dd>{rules.energyAndStyle.voice}</dd>
                  <dt>Energy</dt><dd>{rules.energyAndStyle.energy}</dd>
                  <dt>Production</dt><dd>{rules.energyAndStyle.production}</dd>
                </dl>
              </div>
            )}
            {zones && (
              <div className="rules-card">
                <header className="rules-card__header">
                  <h4 className="rules-card__title">Sensitive Territory</h4>
                  <p className="rules-card__kicker">Three zones the show navigates with extra care.</p>
                </header>
                {zones.preamble && <p>{zones.preamble}</p>}
                {zones.items.length > 0 && (
                  <ol className="rules-card__zones">
                    {zones.items.map((z, i) => <li key={i}>{z}</li>)}
                  </ol>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {gags.length > 0 && (
        <>
          <div className="asterism" aria-hidden="true" />
          <header className="wall__header">
            <h3 className="wall__title">Running Gags</h3>
            <p className="wall__kicker">Recurring bits the audience expects and the hosts honor.</p>
            <span className="wall__count">{gags.length}</span>
          </header>
          <ul className="gags">
            {gags.map((g, i) => (
              <li key={i}>
                <h4>{g.name}</h4>
                <p>{g.description}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      {vocab && (
        <>
          <div className="asterism" aria-hidden="true" />
          <div className="vocab">
            <header className="wall__header" style={{ marginBottom: "var(--space-7)" }}>
              <h3 className="wall__title">Show Vocabulary</h3>
              <p className="wall__kicker">The terms the show uses on air every week.</p>
              <span className="wall__count">
                {Object.values(vocab).reduce((sum, arr) => sum + arr.length, 0)}
              </span>
            </header>
            {["People", "Segments", "Concepts", "Frameworks"].map((cat) => {
              const entries = vocab[cat];
              if (!entries || entries.length === 0) return null;
              return (
                <section key={cat} className="vocab__group">
                  <header className="vocab__group-header">
                    <h4 className="vocab__group-label">{cat}</h4>
                    <p className="vocab__group-kicker">{vocabKickers[cat]}</p>
                    <span className="vocab__group-count">{entries.length}</span>
                  </header>
                  <dl>
                    {entries.map((e, i) => (
                      <>
                        <dt key={`t-${i}`}>{e.term}</dt>
                        <dd key={`d-${i}`}>{e.definition}</dd>
                      </>
                    ))}
                  </dl>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function TheCast({ s, config }: { s: Section; config: CustomerConfig }) {
  const members = s.members ?? [];
  return (
    <ul className="cast" style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {members.map((m) => (
        <li key={m.slug} className="cast__card" data-status={m.status ?? "active"}>
          <div className="cast__portrait">
            <img src={asset(config, m.portrait)} alt="" loading="lazy" />
          </div>
          <h3 className="cast__name">{m.name}</h3>
          <p className="cast__role">{m.role}</p>
        </li>
      ))}
    </ul>
  );
}

function Origin({ s, config }: { s: Section; config: CustomerConfig }) {
  return (
    <>
      {s.founding && (
        <div className="prose prose--origin">
          <p>{s.founding}</p>
        </div>
      )}

      {s.founding && s.incitingIncident && <div className="asterism" aria-hidden="true" />}

      {s.incitingIncident && (
        <blockquote
          className="inciting"
          style={s.incitingBackdrop ? ({ "--inciting-bg": `url("${asset(config, s.incitingBackdrop)}")` } as React.CSSProperties) : undefined}
        >
          <span className="inciting__label">The inciting incident</span>
          <p>{s.incitingIncident}</p>
        </blockquote>
      )}

      {s.incitingIncident && s.milestones && s.milestones.length > 0 && <div className="asterism" aria-hidden="true" />}

      {s.milestones && s.milestones.length > 0 && (
        <ol className="timeline">
          {s.milestones.map((m, i) => (
            <li key={i}>
              <div>
                <div className="timeline__year">{m.year}</div>
                <div className="timeline__date">{m.date}</div>
              </div>
              <div className="timeline__body">
                {m.plate && (
                  <div className="timeline__plate">
                    <img src={asset(config, m.plate)} alt="" loading="lazy" />
                  </div>
                )}
                <div>
                  <h3 className="timeline__title">{m.title}</h3>
                  <p className="timeline__desc">{m.description}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      {s.milestones && s.previouslyKnownAs && s.previouslyKnownAs.length > 0 && <div className="asterism" aria-hidden="true" />}

      {s.previouslyKnownAs && s.previouslyKnownAs.length > 0 && (
        <div className="aliases">
          <span style={{ display: "block", fontFamily: "var(--font-display)", fontSize: "0.72rem", fontWeight: 600, letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--color-text-muted)", padding: "var(--space-5) 0 var(--space-3)" }}>
            Previously known as
          </span>
          <table>
            <tbody>
              {s.previouslyKnownAs.map((p, i) => (
                <tr key={i}>
                  <td>{p.name}</td>
                  <td>{p.period}</td>
                  <td>{p.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ─── Reader ────────────────────────────────────────────────────────── */

export function Reader({
  config,
  edition: ed,
  provenance,
  coverImagePath,
}: ReaderProps) {
  // Internal alias `issue` mirrors the field-shape of the JSON
  // schema (which still uses field-name `issue` in the legacy
  // editions and `edition` going forward). The loader's normalize()
  // unifies both into Edition.edition, so we read `ed.edition` for
  // the version, `ed.show` for the show metadata, etc.
  const { show, editionLabel } = ed;
  const issue = ed; // legacy-style alias used by the JSX below.

  // Cover background image. When the customer doesn't supply one, we
  // simply don't set the --cover-image custom property; the cover
  // CSS falls back to its flat color treatment.
  const coverStyle = coverImagePath
    ? ({
        '--cover-image': `url("${asset(config, coverImagePath)}")`,
      } as React.CSSProperties)
    : undefined;

  // Title: full title with hosts comes from config.brand.fullTitle.
  // The legacy MiTL rendering split into "Show Name" + accent-span
  // "with Hosts"; we preserve that split when the customer's full
  // title contains a " with " separator, otherwise we render the
  // full title as a single line. This keeps the accent treatment
  // for MiTL and gracefully handles customers whose titles aren't
  // "Show with Hosts"-shaped.
  const titleMatch = config.brand.fullTitle.match(/^(.+?)\s+with\s+(.+)$/);
  const titleMain = titleMatch ? titleMatch[1]! : config.brand.fullTitle;
  const titleAccent = titleMatch ? `with ${titleMatch[2]!}` : null;

  return (
    <>
      {/* Cover spread — the masthead of the periodical */}
      <header className="cover" style={coverStyle}>
        <div className="cover__inner">
          <h1 className="cover__title">
            {titleMain}
            {titleAccent && (
              <>
                {' '}
                <span className="accent">{titleAccent}</span>
              </>
            )}
          </h1>

          <p className="cover__tagline">{config.brand.tagline}</p>

          {/* Cover meta strip — lives inside the dark band at the bottom
              so it reads cleanly against the gradient. Above the vitals,
              below the headline. Two lines: edition/label, then
              season/established/city. */}
          <div className="cover__meta">
            <div className="masthead">
              <span className="masthead__issue">Edition {issue.edition}</span>
              <span className="masthead__sep">·</span>
              <span>{editionLabel}</span>
            </div>
            <p className="eyebrow">
              <span>{show.season}</span>
              <span className="sep">·</span>
              <span>Established {show.established}</span>
              <span className="sep">·</span>
              <span>{show.city}</span>
            </p>
          </div>

          <dl className="cover__vitals">
            <div>
              <dt className="cover__vital-label">Runtime</dt>
              <dd className="cover__vital-value">{show.runtime}</dd>
            </div>
            <div>
              <dt className="cover__vital-label">Schedule</dt>
              <dd className="cover__vital-value">{show.schedule}</dd>
            </div>
            <div>
              <dt className="cover__vital-label">Format</dt>
              <dd className="cover__vital-value">{show.format}</dd>
            </div>
            <div>
              <dt className="cover__vital-label">Address</dt>
              <dd className="cover__vital-value">{show.address}</dd>
            </div>
          </dl>
        </div>
      </header>

      {/* Corrections banner — slim one-line acknowledgement above
          the first section, with a link to the full corrections
          page for this Edition. The full list lives at
          /edition/<version>/corrections so the bible reads as a
          bible, not a changelog, as the trail grows over time.
          The trust statement is unchanged: corrections are part of
          the canonical signed Edition (they live in the same JSON
          that gets hashed and signed). Press citing 'Edition 1.4.4
          corrects the People ordering' is citing a claim that
          itself carries cryptographic provenance. */}
      {issue.corrections && issue.corrections.length > 0 && (
        <aside className="shell corrections-banner" aria-label="Corrections in this edition">
          <span className="corrections-banner__eyebrow">Corrections</span>
          <span className="corrections-banner__text">
            This edition carries{" "}
            {issue.corrections.length === 1
              ? "one correction"
              : `${issue.corrections.length} corrections`}
            {" "}from prior editions.
          </span>
          <a className="corrections-banner__link" href={`/edition/${issue.edition}/corrections`}>
            Read them →
          </a>
        </aside>
      )}

      {/* Sections — render in order, type-dispatch by section id */}
      <main className="shell">
        {issue.sections.map((section) => (
          <section key={section.id} id={section.id} className="section">
            <header className="section__head">
              <span className="section__num">{section.num}</span>
              <div className="section__head-text">
                <h2 className="section__title">{section.title}</h2>
                <p className="section__kicker">{section.kicker}</p>
              </div>
            </header>
            <div className="section__rule" />

            {section.id === "the-show" && <TheShow s={section} config={config} />}
            {section.id === "why-it-exists" && <WhyItExists s={section} config={config} />}
            {section.id === "the-voice" && <TheVoice s={section} config={config} />}
            {section.id === "the-cast" && <TheCast s={section} config={config} />}
            {section.id === "origin" && <Origin s={section} config={config} />}
          </section>
        ))}
      </main>

      {/* Colophon — the trust statement.
          The Show SoR isn't just a content register; it's a record of
          truth and authority for the show. "Canonical, dated, archived"
          is the load-bearing phrase. The body copy is customer-supplied
          via config.brand.colophon — each customer writes their own
          line about who edits the bible, what type-system they use,
          and any other identifying mark. The chassis only appends
          the publication metadata and the link back to ConversationOS. */}
      <footer className="shell">
        <div className="colophon">
          <p className="colophon__body">
            {config.brand.colophon}{' '}Built and published with{' '}
            <a
              href="https://conversationos.live"
              style={{ color: 'var(--color-accent)' }}
            >
              ConversationOS
            </a>
            . Published from {show.city} on {issue.lastRevised}. Edition{' '}
            {issue.edition}
            {issue.supersedes ? <> supersedes Edition {issue.supersedes}</> : null}
            .
          </p>
          {provenance && <ProvenanceLine edition={issue.edition} provenance={provenance} />}
          <p className="colophon__meta">
            <a href={canonicalUrl(config, '/')}>
              {hostFromCanonical(config.domain.canonical)}
            </a>
            <span className="colophon__sep">·</span>
            <span>Edition {issue.edition}</span>
            <span className="colophon__sep">·</span>
            <span>Show SoR</span>
          </p>
        </div>
      </footer>
    </>
  );
}

/* ─── Provenance line ───────────────────────────────────────────────────
 *
 * The trust statement made operational. Three claims, each verifiable
 * independently of us:
 *
 *   - SHA-256: integrity. The bytes you have match the bytes we signed.
 *   - Sigstore + Rekor: authenticity. A GitHub Actions workflow in this
 *     repo, on main, signed those bytes, and the signature is in a
 *     public append-only log we cannot rewrite.
 *   - OpenTimestamps: independent time. The hash is committed (or being
 *     committed) to the Bitcoin blockchain so a third party with no
 *     stake in Mornings in the Lab can prove WHEN the bytes existed.
 *
 * The link to /integrity is the load-bearing part: it tells press how
 * to verify in four commands. Without that link, this is theater.
 * With it, this is provenance. */
/** Bare hostname (no protocol, no trailing slash) for footer display. */
function hostFromCanonical(canonical: string): string {
  return canonical.replace(/^https?:\/\//, '').replace(/\/+$/, '')
}

function ProvenanceLine({
  edition,
  provenance,
}: {
  edition: string
  provenance: EditionProvenance
}) {
  if (provenance.state === "unsigned") {
    return (
      <p className="colophon__provenance colophon__provenance--pending">
        Provenance: cryptographic attestation for Edition {edition} is being generated and will appear here shortly. <a href="/integrity">Verification policy</a>.
      </p>
    );
  }
  const anchored = provenance.state === "signed-and-anchored";
  return (
    <p className="colophon__provenance">
      <strong>Provenance.</strong>{" "}
      SHA-256 <code>{shortDigest(provenance.sha256)}</code>.{" "}
      Signed via Sigstore{" "}
      {provenance.rekorUrl ? (
        <>(<a href={provenance.rekorUrl} rel="noopener">Rekor #{provenance.rekorLogIndex}</a>)</>
      ) : (
        <>(Rekor)</>
      )}.{" "}
      Independently timestamped via OpenTimestamps{" "}
      {anchored ? "— Bitcoin-anchored" : "— Bitcoin attestation pending"}.{" "}
      <a href="/integrity">Verify independently</a>.
    </p>
  );
}
