/**
 * `ChassisIntegrityPage` — the chassis-rendered integrity / verification
 * page for a customer bible.
 *
 * The public face of the customer's Show System of Record's
 * cryptographic provenance. Plain English first. Copy-pasteable
 * verifier second. Per-edition table third. Honest about what
 * cryptography can and cannot prove.
 *
 * Linked from every Edition's colophon. Press cites it. Reporters
 * verify with it. Adversaries confront it.
 *
 * MULTI-CUSTOMER
 *
 * The integrity page is heavily parameterized:
 *
 *   - Customer name / brand strings        → config.brand.{name, ...}
 *   - GitHub repo URLs in citations         → config.signing.repo
 *   - Sigstore workflow filename            → config.signing.workflow
 *   - Sigstore subject + Rekor links        → resolveSigningIdentity
 *   - Verifier-script curl URLs             → config.domain.canonical +
 *                                             config.editionsDir (legacy
 *                                             customers may use "issues",
 *                                             new customers use "editions")
 *   - Edition list                          → loadEditions(config)
 *
 * Customer repo wiring (app/integrity/page.tsx, server component):
 *
 *   import { ChassisIntegrityPage } from '@conversationos/bible-chassis/pages'
 *   import { config } from '../../customer.config.js'
 *
 *   export default function Page() {
 *     return <ChassisIntegrityPage config={config} />
 *   }
 */

import * as React from 'react'

import { loadEditions } from '../lib/edition-loader.js'
import {
  DEFAULT_EDITIONS_DIR,
  getEditionProvenance,
  resolveSigningIdentity,
  shortDigest,
  SIGNING_ISSUER,
} from '../lib/integrity.js'
import type { CustomerConfig } from '../types/customer-config.js'

export interface ChassisIntegrityPageProps {
  config: CustomerConfig
  /**
   * Optional verifier script content to render in the "The verifier
   * script" section. Customer repos typically supply this by reading
   * `scripts/verify-edition.sh` (or `verify-issue.sh` for legacy
   * customers) at build time. When omitted, the page omits the
   * script-listing section.
   */
  verifierScript?: string
}

/**
 * Public URL the bytes-mirror sync writes editions to. New customers
 * default to "/editions/<v>.json"; MiTL-legacy customers override to
 * "/issues/<v>.json" via `config.legacy.publicIssuesPath`.
 */
function publicBytePath(config: CustomerConfig, version: string): string {
  const segment = config.legacy?.publicIssuesPath ? 'issues' : 'editions'
  return `/${segment}/${version}.json`
}

function publicProofPath(
  config: CustomerConfig,
  version: string,
  ext: 'sha256' | 'sigstore' | 'ots',
): string {
  const segment = config.legacy?.publicIssuesPath ? 'issues' : 'editions'
  return `/${segment}/${version}.${ext}`
}

export function ChassisIntegrityPage({
  config,
  verifierScript,
}: ChassisIntegrityPageProps): React.ReactElement {
  // Load every edition and its provenance for the table.
  const editions = loadEditions(config)
  const provenance = Object.keys(editions)
    // Already sorted newest-first by `loadEditions`.
    .map((version) => getEditionProvenance(config, version))
  const anySigned = provenance.some((p) => p.state !== 'unsigned')

  // The "latest" edition for the verifier example. Falls back to the
  // configured current edition if no signed editions exist yet.
  const exampleVersion =
    provenance.find((p) => p.state !== 'unsigned')?.version ??
    config.currentEdition

  // Sigstore identity at the CURRENT signing repo. For verifier
  // examples we want the "latest" identity, not a per-edition one.
  // Handoff events affect older editions; the verifier example
  // illustrates the current rules.
  const { subject: currentSigningSubject } = resolveSigningIdentity(config)

  const editionsDir = config.editionsDir ?? DEFAULT_EDITIONS_DIR
  const canonical = config.domain.canonical.replace(/\/+$/, '')

  const repoUrl = `https://github.com/${config.signing.repo}`
  const workflow = config.signing.workflow ?? 'sign-edition.yml'

  // Verifier script citation filename. Defaults to the chassis-native
  // "verify-edition.sh" but customers with a pre-chassis published
  // verifier (MiTL: "verify-issue.sh") override via
  // `config.legacy.verifierScriptName`. The filename is a citation;
  // it does NOT change which commands the verifier runs.
  const verifierScriptName =
    config.legacy?.verifierScriptName ?? 'verify-edition.sh'

  const disclosures = config.integrity?.disclosures ?? []

  return (
    <main className="shell integrity">
      <header className="integrity__header">
        <p className="integrity__eyebrow">Verification</p>
        <h1 className="integrity__title">
          The math says it&rsquo;s authoritative.
        </h1>
        <p className="integrity__lede">
          Every edition of the {config.brand.name}{' '}
          <strong>Show System of Record</strong> is cryptographically
          signed and committed to a public append-only log we cannot
          rewrite. You do not have to take our word for anything you read
          on this site. You can verify it in four commands.
        </p>
      </header>

      <section className="integrity__section">
        <h2>What is attested</h2>
        <p>
          Three claims, each verifiable independently of {config.brand.name},
          of GitHub, and of each other:
        </p>
        <dl className="integrity__claims">
          <dt>Integrity</dt>
          <dd>
            A SHA-256 digest of the canonical JSON bytes is published for
            every edition. If the bytes you have do not produce that
            digest, you are not looking at the edition we attested.
          </dd>
          <dt>Authenticity</dt>
          <dd>
            A <a href="https://www.sigstore.dev">Sigstore</a> signature is
            produced by the GitHub Actions workflow{' '}
            <code>.github/workflows/{workflow}</code> on the{' '}
            <code>main</code> branch of{' '}
            <a href={repoUrl}>{config.signing.repo}</a>, using short-lived
            certificates issued by{' '}
            <code>token.actions.githubusercontent.com</code>. The signature
            is committed to the{' '}
            <a href="https://docs.sigstore.dev/logs/overview/">Rekor</a>{' '}
            public transparency log run by the Linux Foundation. Rekor is
            append-only. We cannot delete or alter an entry once it lands.
          </dd>
          <dt>Independent time</dt>
          <dd>
            An <a href="https://opentimestamps.org">OpenTimestamps</a>{' '}
            proof commits the SHA-256 digest to the Bitcoin blockchain via
            a non-profit calendar service. After a Bitcoin block is mined
            containing the aggregated root, the hash is anchored in a
            database independent of GitHub, of Sigstore, and of us. A
            reporter with no relationship to {config.brand.name} can prove
            when a given edition&rsquo;s bytes existed.
          </dd>
        </dl>
      </section>

      <section className="integrity__section">
        <h2>What is NOT attested</h2>
        <p>
          Cryptography proves <em>who signed what and when</em>. It does
          not prove that the content of the edition is true. No
          mathematics gives that. We accept that asymmetry. The reason we
          sign is so that quiet revision is impossible: every published
          version of every edition is on the record, in a place we cannot
          edit, forever.
        </p>
      </section>

      <section className="integrity__section">
        <h2>Verify in four commands</h2>
        <p>
          Requires <code>sha256sum</code> (any Linux/macOS),{' '}
          <a href="https://github.com/sigstore/cosign">cosign</a>, and the{' '}
          <a href="https://opentimestamps.org">OpenTimestamps client</a>{' '}
          (<code>pip install opentimestamps-client</code>).
        </p>
        <pre className="integrity__code">
          <code>{verifierExample({
            canonical,
            exampleVersion,
            publicBytePath: publicBytePath(config, exampleVersion),
            publicSha256Path: publicProofPath(config, exampleVersion, 'sha256'),
            publicSigstorePath: publicProofPath(config, exampleVersion, 'sigstore'),
            publicOtsPath: publicProofPath(config, exampleVersion, 'ots'),
            signingSubject: currentSigningSubject,
            signingIssuer: SIGNING_ISSUER,
          })}</code>
        </pre>
        {verifierScript && (
          <p className="integrity__note">
            A single script that does all four is below. Save it as{' '}
            <code>{verifierScriptName}</code> and run{' '}
            <code>bash {verifierScriptName} {exampleVersion}</code>.
          </p>
        )}
      </section>

      <section className="integrity__section">
        <h2>Editions on the record</h2>
        {anySigned ? (
          <table className="integrity__table">
            <thead>
              <tr>
                <th>Edition</th>
                <th>SHA-256</th>
                <th>Sigstore (Rekor)</th>
                <th>OpenTimestamps</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {provenance.map((p) => (
                <tr key={p.version}>
                  <td>
                    <a href={`/edition/${p.version}`}>Edition {p.version}</a>
                  </td>
                  <td>
                    <code>{shortDigest(p.sha256, 16)}</code>
                  </td>
                  <td>
                    {p.rekorUrl ? (
                      <a href={p.rekorUrl} rel="noopener">
                        #{p.rekorLogIndex}
                      </a>
                    ) : (
                      <span>—</span>
                    )}
                  </td>
                  <td>
                    {p.hasOtsProof ? (
                      <a href={publicProofPath(config, p.version, 'ots')}>
                        {p.version}.ots
                      </a>
                    ) : (
                      <span>—</span>
                    )}
                  </td>
                  <td>
                    {p.state === 'signed-and-anchored' && 'Bitcoin-anchored'}
                    {p.state === 'signed-and-pending' &&
                      'Pending Bitcoin upgrade'}
                    {p.state === 'unsigned' && 'Signing in progress'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="integrity__note">
            Cryptographic provenance is rolling out now. The verification
            policy above applies to every edition going forward.
          </p>
        )}
      </section>

      {/* Customer-specific integrity disclosures. Renders between
          "Editions on the record" and "The verifier script" so the
          honest-context framing reaches readers before the verifier
          how-to. One <section> per disclosure, in declaration order.
          Body is rendered via dangerouslySetInnerHTML so customers
          can include inline links and <code> tags. */}
      {disclosures.map((d, i) => (
        <section className="integrity__section" key={`disclosure-${i}`}>
          <h2>{d.title}</h2>
          <div
            className="integrity__disclosure"
            dangerouslySetInnerHTML={{ __html: d.body }}
          />
        </section>
      ))}

      {/* Signing-identity handoff timeline. Only renders when the
          customer has documented at least one handoff event (Option 2
          → Option 1 transfer, or any other repo rename). Press
          verifying older editions needs to know the OIDC subject
          changed at a documented boundary. */}
      {config.signing.handoffEvents && config.signing.handoffEvents.length > 0 && (
        <section className="integrity__section">
          <h2>Signing-identity handoffs</h2>
          <p>
            This bible&rsquo;s signing identity has changed at documented
            boundaries. Editions signed before each handoff verify against
            the previous GitHub repo; editions signed after verify against
            the new one. The signatures themselves remain valid forever —
            the handoff is a citation aid, not a cryptographic event.
          </p>
          <ul className="integrity__handoffs">
            {config.signing.handoffEvents.map((h, i) => (
              <li key={i}>
                <strong>{h.date}</strong>: editions through{' '}
                <code>{h.lastEditionUnderPrevious}</code> are signed by{' '}
                <a href={`https://github.com/${h.previousRepo}`}>
                  {h.previousRepo}
                </a>
                ; editions after are signed by{' '}
                <a href={`https://github.com/${h.newRepo}`}>{h.newRepo}</a>.{' '}
                {h.note}
              </li>
            ))}
          </ul>
        </section>
      )}

      {verifierScript && (
        <section className="integrity__section">
          <h2>The verifier script</h2>
          <p>
            Copy this to <code>{verifierScriptName}</code>. The same
            file lives in the repository at{' '}
            <a href={`${repoUrl}/blob/main/scripts/${verifierScriptName}`}>
              scripts/{verifierScriptName}
            </a>
            .
          </p>
          <pre className="integrity__code">
            <code>{verifierScript}</code>
          </pre>
        </section>
      )}

      <section className="integrity__section">
        <h2>The full policy</h2>
        <p>
          This page is the operational summary. For the complete
          Provenance Policy — who signs, what we do not claim, how
          corrections work, why this design and not the alternatives,
          and the operational policy for the publishing team — see the{' '}
          <a href={`${repoUrl}/blob/main/docs/PROVENANCE.md`}>
            Provenance Policy
          </a>{' '}
          in the bible repository.
        </p>
      </section>

      <footer className="integrity__footer">
        <p>
          <a href="/">{hostFromCanonical(config.domain.canonical)}</a>{' '}
          <span aria-hidden="true">·</span> Show System of Record{' '}
          <span aria-hidden="true">·</span>{' '}
          <a href={`${repoUrl}/blob/main/docs/PROVENANCE.md`}>
            Provenance Policy
          </a>{' '}
          <span aria-hidden="true">·</span>{' '}
          <span title="On-disk editions directory">
            <code>{editionsDir}/</code>
          </span>
        </p>
      </footer>
    </main>
  )
}

interface VerifierExampleArgs {
  canonical: string
  exampleVersion: string
  publicBytePath: string
  publicSha256Path: string
  publicSigstorePath: string
  publicOtsPath: string
  signingSubject: string
  signingIssuer: string
}

function verifierExample(a: VerifierExampleArgs): string {
  const v = a.exampleVersion
  return `# 1. Download the canonical bytes and the three proofs.
curl -O ${a.canonical}${a.publicBytePath}
curl -O ${a.canonical}${a.publicSha256Path}
curl -O ${a.canonical}${a.publicSigstorePath}
curl -O ${a.canonical}${a.publicOtsPath}

# 2. Confirm the bytes match the published hash.
sha256sum -c ${v}.sha256

# 3. Confirm the Sigstore signature and Rekor log entry.
cosign verify-blob \\
  --bundle ${v}.sigstore \\
  --certificate-identity "${a.signingSubject}" \\
  --certificate-oidc-issuer "${a.signingIssuer}" \\
  ${v}.json

# 4. Confirm the OpenTimestamps proof.
ots verify ${v}.ots -f ${v}.json`
}

function hostFromCanonical(canonical: string): string {
  return canonical.replace(/^https?:\/\//, '').replace(/\/+$/, '')
}
