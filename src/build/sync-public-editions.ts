/**
 * `syncPublicEditions(config)` — build-time script that copies signed
 * Edition bytes from the customer's `editionsDir` to a public-served
 * directory so verifiers can fetch them from the deployed site.
 *
 * Source of truth: the customer's `editionsDir` (default
 * `data/editions/`). Each Edition JSON ships with three signed
 * siblings produced by `sign-edition.yml`:
 *
 *   data/editions/1.5.1.json
 *   data/editions/1.5.1.sha256
 *   data/editions/1.5.1.sigstore
 *   data/editions/1.5.1.ots
 *
 * The verifier instructions on the `/integrity` page tell press to
 * fetch these from `<canonical>/editions/<v>.json` (or `<v>.ots`,
 * etc.). For that to work, the same bytes must be in the static-
 * export's `public/editions/` directory. This function copies them
 * there.
 *
 * BYTE-EXACT PRESERVATION
 *
 * The bytes copied here are the bytes that were signed. Any
 * transformation — even a trailing-newline normalization — would
 * change the SHA-256 and invalidate the signature. We use
 * `copyFileSync`, NOT a stream rewrite, NOT a JSON.parse + stringify.
 *
 * LEGACY: `config.legacy.publicIssuesPath`
 *
 * MiTL's published verifier script and Rekor entries cite
 * `https://mornings.live/issues/<v>.json` — the legacy plural path.
 * When `config.legacy.publicIssuesPath` is true the chassis writes
 * to `public/issues/` instead of `public/editions/`. Same bytes,
 * different served path. Customers without legacy URLs get the
 * neutral `public/editions/` default.
 *
 * USAGE
 *
 * Customer repos invoke this script from their build, before
 * `next build`:
 *
 *   // scripts/sync-public-editions.mjs
 *   import { syncPublicEditions } from '@conversationos/bible-chassis/build'
 *   import { config } from '../customer.config.js'
 *   syncPublicEditions(config)
 *
 *   // package.json
 *   "build": "node scripts/sync-public-editions.mjs && next build"
 *
 * The function is pure node/fs; safe in CI, safe at the CLI.
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
} from 'node:fs'
import { join } from 'node:path'

import { DEFAULT_EDITIONS_DIR } from '../lib/integrity.js'
import type { CustomerConfig } from '../types/customer-config.js'

export interface SyncPublicEditionsResult {
  /** Absolute path the bytes were copied FROM. */
  sourceDir: string
  /** Absolute path the bytes were copied TO. */
  destDir: string
  /** Number of files copied. */
  copied: number
  /** Number of non-proof files in `sourceDir` that were ignored. */
  skipped: number
}

const PROOF_EXTENSIONS = new Set(['.json', '.sha256', '.sigstore', '.ots'])

export function syncPublicEditions(
  config: CustomerConfig,
): SyncPublicEditionsResult {
  const repoRoot = process.cwd()
  const sourceDir = join(
    repoRoot,
    config.editionsDir ?? DEFAULT_EDITIONS_DIR,
  )
  const destSegment = config.legacy?.publicIssuesPath ? 'issues' : 'editions'
  const destDir = join(repoRoot, 'public', destSegment)

  if (!existsSync(sourceDir)) {
    throw new Error(
      `syncPublicEditions: source directory does not exist: ${sourceDir}. ` +
        `Did you point config.editionsDir at the right path? ` +
        `(Default: ${DEFAULT_EDITIONS_DIR})`,
    )
  }

  mkdirSync(destDir, { recursive: true })

  let copied = 0
  let skipped = 0

  for (const name of readdirSync(sourceDir)) {
    const dot = name.lastIndexOf('.')
    if (dot < 0) {
      skipped += 1
      continue
    }
    const ext = name.slice(dot)
    if (!PROOF_EXTENSIONS.has(ext)) {
      skipped += 1
      continue
    }

    const src = join(sourceDir, name)
    if (!statSync(src).isFile()) {
      skipped += 1
      continue
    }

    const dst = join(destDir, name)
    // copyFileSync is byte-exact. Do NOT switch to a stream rewrite,
    // and do NOT introduce JSON.parse + stringify here. Any
    // transformation breaks the signature.
    copyFileSync(src, dst)
    copied += 1
  }

  return { sourceDir, destDir, copied, skipped }
}
