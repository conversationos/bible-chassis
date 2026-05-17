/**
 * Provenance / integrity metadata loader.
 *
 * Reads the proof siblings (`.sha256`, `.sigstore`, `.ots`) that the
 * customer's signing workflow produces alongside each Edition JSON.
 * Build-time only. No runtime dependency on any external service. If
 * a proof file is missing, the corresponding field is null and the
 * integrity UI surfaces "Pending" honestly rather than fabricating.
 *
 * SOURCE OF TRUTH
 *
 * The bytes signed by Sigstore are the contents of the Edition JSON
 * file ON DISK at the editions directory. The build-time
 * `syncPublicEditions` script copies those exact bytes to the static
 * export's public directory so verifier URLs serve the same bytes
 * that were signed. Editions dir is the source of truth; public dir
 * is the served view.
 *
 * MULTI-CUSTOMER PARAMETERIZATION
 *
 * The legacy MiTL chassis hardcoded:
 *   - `data/issues/<v>.*` as the editions directory
 *   - `morningsinthelab/mornings-live` as the signing repo
 *   - `sign-issue.yml` as the workflow filename
 *
 * The chassis version drives all three from `CustomerConfig`:
 *   - `editionsDir` (defaults to "data/editions"; MiTL overrides to "data/issues")
 *   - `signing.repo` (per-customer; e.g. "conversationos/<slug>-bible")
 *   - `signing.workflow` (defaults to "sign-edition.yml"; MiTL overrides to "sign-issue.yml")
 *   - `signing.branch` (defaults to "main")
 *
 * Editions signed across a signing-identity handoff event verify
 * against the previous repo for editions ≤ `lastEditionUnderPrevious`
 * and the new repo for editions after. `resolveSigningIdentity()`
 * does that switch by inspecting `config.signing.handoffEvents`.
 */

import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

import type {
  CustomerConfig,
  SigningHandoffEvent,
} from '../types/customer-config.js'

/**
 * Default editions directory if a config doesn't specify one.
 * Brand-new customers default to this. MiTL overrides to "data/issues"
 * for byte-path stability with its pre-chassis signed history.
 */
export const DEFAULT_EDITIONS_DIR = 'data/editions'

/**
 * The Sigstore issuer for GitHub-OIDC keyless signatures. Stable
 * across all chassis customers because GitHub Actions' OIDC issuer
 * is global. Exported for use by the integrity page's verifier UI.
 */
export const SIGNING_ISSUER = 'https://token.actions.githubusercontent.com'

/**
 * Resolves the absolute path to the editions directory for a config.
 * Customer repos may override `editionsDir` to point elsewhere (e.g.
 * MiTL's "data/issues"); the default is `data/editions`.
 */
export function resolveEditionsDir(config: CustomerConfig): string {
  const rel = config.editionsDir ?? DEFAULT_EDITIONS_DIR
  return join(process.cwd(), rel)
}

/**
 * Computes the expected Sigstore OIDC subject for an Edition signed
 * under a given config. Accounts for signing-identity handoff events:
 * editions signed BEFORE a handoff verify against the previous repo;
 * editions signed AFTER verify against the new repo.
 *
 * @param config Customer chassis config.
 * @param editionVersion The Edition version being resolved. Optional;
 *        when omitted, returns the current (latest) signing identity.
 */
export function resolveSigningIdentity(
  config: CustomerConfig,
  editionVersion?: string,
): { repo: string; workflow: string; branch: string; subject: string } {
  const workflow = config.signing.workflow ?? 'sign-edition.yml'
  const branch = config.signing.branch ?? 'main'

  let repo = config.signing.repo
  if (editionVersion && config.signing.handoffEvents?.length) {
    const handoff = findApplicableHandoff(
      config.signing.handoffEvents,
      editionVersion,
    )
    if (handoff) repo = handoff.previousRepo
  }

  const subject =
    `https://github.com/${repo}/.github/workflows/${workflow}@refs/heads/${branch}`
  return { repo, workflow, branch, subject }
}

/**
 * Find the handoff (if any) that an edition predates. Returns the
 * handoff so the caller can look up the *previous* repo for that
 * pre-handoff edition.
 *
 * Strategy: among all handoffs whose `lastEditionUnderPrevious` >= the
 * given edition (i.e. this edition was signed before or at the handoff
 * boundary), pick the EARLIEST. That's the relevant one — earlier
 * handoffs are about even-older edition windows.
 */
function findApplicableHandoff(
  handoffs: ReadonlyArray<SigningHandoffEvent>,
  editionVersion: string,
): SigningHandoffEvent | null {
  const sorted = [...handoffs].sort((a, b) => a.date.localeCompare(b.date))
  for (const h of sorted) {
    if (compareVersions(editionVersion, h.lastEditionUnderPrevious) <= 0) {
      return h
    }
  }
  return null
}

/**
 * Compare two semver-ish dot-separated version strings. -1 if a < b,
 * 0 if equal, 1 if a > b. Padding-aware: "1.4" vs "1.4.0" → equal.
 */
function compareVersions(a: string, b: string): number {
  const aParts = a.split('.').map((n) => parseInt(n, 10))
  const bParts = b.split('.').map((n) => parseInt(n, 10))
  const len = Math.max(aParts.length, bParts.length)
  for (let i = 0; i < len; i++) {
    const ai = aParts[i] ?? 0
    const bi = bParts[i] ?? 0
    if (ai < bi) return -1
    if (ai > bi) return 1
  }
  return 0
}

/**
 * The high-level provenance status of an Edition. Drives the
 * integrity page's badge color and label.
 */
export type ProvenanceState =
  /** SHA-256 + Sigstore signature + OTS proof anchored in Bitcoin. */
  | 'signed-and-anchored'
  /** SHA-256 + Sigstore signature + OTS calendar-only (Bitcoin pending). */
  | 'signed-and-pending'
  /** No proofs on disk yet. */
  | 'unsigned'

/**
 * Per-edition provenance. Returned by `getEditionProvenance`.
 */
export interface EditionProvenance {
  /** Edition version this provenance applies to. e.g. "1.5.1". */
  readonly version: string
  /** SHA-256 hex of the Edition JSON, or null if no .sha256 file. */
  readonly sha256: string | null
  /** Rekor transparency-log index of the Sigstore signature. */
  readonly rekorLogIndex: number | null
  /** Public Rekor search URL for the signature (or null if unsigned). */
  readonly rekorUrl: string | null
  /** True if a .sigstore bundle exists for this edition. */
  readonly hasSigstoreBundle: boolean
  /** True if an .ots OpenTimestamps proof exists. */
  readonly hasOtsProof: boolean
  /** Size of the .ots file in bytes (or null if no file). */
  readonly otsBytes: number | null
  /** High-level state. Drives the UI badge. */
  readonly state: ProvenanceState
  /** ISO timestamp of first attestation (from Rekor integratedTime). */
  readonly firstAttestedAt: string | null
  /** The OIDC subject expected for this edition's signature. */
  readonly expectedSigningSubject: string
}

function readSha256(
  editionsDir: string,
  version: string,
): string | null {
  const path = join(editionsDir, `${version}.sha256`)
  if (!existsSync(path)) return null
  const contents = readFileSync(path, 'utf8').trim()
  // Format is "<hex>  <relative-path>"; take the hex.
  const hex = contents.split(/\s+/)[0]
  if (!hex || !/^[a-f0-9]{64}$/i.test(hex)) return null
  return hex.toLowerCase()
}

function readSigstoreField(
  editionsDir: string,
  version: string,
  picker: (bundle: any) => unknown,
): number | null {
  const path = join(editionsDir, `${version}.sigstore`)
  if (!existsSync(path)) return null
  try {
    const bundle = JSON.parse(readFileSync(path, 'utf8'))
    const raw = picker(bundle)
    if (raw == null) return null
    const n = typeof raw === 'string' ? parseInt(raw, 10) : Number(raw)
    return Number.isFinite(n) ? n : null
  } catch {
    return null
  }
}

/**
 * Read the Rekor log index from a .sigstore bundle. cosign emits two
 * possible schemas depending on version:
 *   - Legacy v0.1 (base64Signature + cert + rekorBundle): index at
 *     `rekorBundle.Payload.logIndex`.
 *   - New v0.2+ Sigstore protobuf bundle: index at
 *     `verificationMaterial.tlogEntries[0].logIndex`.
 * `cosign verify-blob` handles both formats; we only need the index
 * for display.
 */
function readRekorIndex(
  editionsDir: string,
  version: string,
): number | null {
  return readSigstoreField(
    editionsDir,
    version,
    (b) =>
      b?.rekorBundle?.Payload?.logIndex ??
      b?.verificationMaterial?.tlogEntries?.[0]?.logIndex,
  )
}

function readIntegratedTime(
  editionsDir: string,
  version: string,
): number | null {
  return readSigstoreField(
    editionsDir,
    version,
    (b) =>
      b?.rekorBundle?.Payload?.integratedTime ??
      b?.verificationMaterial?.tlogEntries?.[0]?.integratedTime,
  )
}

function readOtsBytes(
  editionsDir: string,
  version: string,
): number | null {
  const path = join(editionsDir, `${version}.ots`)
  if (!existsSync(path)) return null
  try {
    return statSync(path).size
  } catch {
    return null
  }
}

function readFirstAttestedAt(
  editionsDir: string,
  version: string,
): string | null {
  // Authoritative: Rekor integratedTime — when Rekor incorporated
  // the signature into its append-only log. Falls back to file mtime
  // for malformed bundles missing integratedTime.
  const t = readIntegratedTime(editionsDir, version)
  if (t != null) return new Date(t * 1000).toISOString()

  const path = join(editionsDir, `${version}.sigstore`)
  if (!existsSync(path)) return null
  try {
    return statSync(path).mtime.toISOString()
  } catch {
    return null
  }
}

/**
 * Load full provenance for one Edition version.
 *
 * Build-time only — uses the node:fs sync APIs. Safe to call from
 * Next.js server components, static-export build steps, and CLI
 * scripts. NOT safe in the browser.
 *
 * @param config The customer's chassis config.
 * @param version The Edition version. e.g. "1.5.1".
 */
export function getEditionProvenance(
  config: CustomerConfig,
  version: string,
): EditionProvenance {
  const editionsDir = resolveEditionsDir(config)
  const { subject } = resolveSigningIdentity(config, version)

  const sha256 = readSha256(editionsDir, version)
  const rekorLogIndex = readRekorIndex(editionsDir, version)
  const hasSigstoreBundle = existsSync(
    join(editionsDir, `${version}.sigstore`),
  )
  const otsBytes = readOtsBytes(editionsDir, version)
  const hasOtsProof = otsBytes != null
  const firstAttestedAt = readFirstAttestedAt(editionsDir, version)

  let state: ProvenanceState = 'unsigned'
  if (sha256 && hasSigstoreBundle && hasOtsProof) {
    // Heuristic: a Bitcoin-upgraded .ots is bigger than a fresh
    // calendar-only one. We don't parse the OTS binary format here;
    // we report calendar-vs-Bitcoin honestly via this size threshold.
    // The verifier script tells the authoritative story.
    state =
      (otsBytes ?? 0) > 1200
        ? 'signed-and-anchored'
        : 'signed-and-pending'
  }

  return {
    version,
    sha256,
    rekorLogIndex,
    rekorUrl:
      rekorLogIndex != null
        ? `https://search.sigstore.dev/?logIndex=${rekorLogIndex}`
        : null,
    hasSigstoreBundle,
    hasOtsProof,
    otsBytes,
    state,
    firstAttestedAt,
    expectedSigningSubject: subject,
  }
}

/**
 * Truncate a SHA-256 for display. Returns the em-dash for missing hashes.
 */
export function shortDigest(sha256: string | null, len = 12): string {
  if (!sha256) return '—'
  return `${sha256.slice(0, len)}…${sha256.slice(-4)}`
}
