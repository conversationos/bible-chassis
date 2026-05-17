/**
 * Edition loader.
 *
 * Reads the customer's editions directory at build time, normalizes
 * each JSON file via `normalizeEdition`, and exposes the resulting
 * Edition set through three accessors.
 *
 * BUILD-TIME ONLY
 *
 * Uses `node:fs` sync APIs. Safe in server components, static-export
 * build steps, and CLI scripts. NOT safe in the browser. Calls
 * `process.cwd()` to resolve the editions directory; that's the
 * customer-repo build root.
 *
 * MULTI-CUSTOMER
 *
 * The legacy MiTL chassis hard-imported each edition by filename in
 * `lib/edition.ts`:
 *
 *   import edition14 from "@/data/issues/1.4.json";
 *   import edition141 from "@/data/issues/1.4.1.json";
 *   ...
 *
 * That model required a code change for every new edition. The
 * chassis version reads `readdirSync` instead, so a new edition is
 * a JSON commit, not a TS commit. The customer's `customer.config.ts`
 * declares which edition is the "current" one for the home route;
 * everything else is auto-discovered.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { CustomerConfig } from '../types/customer-config.js'
import {
  normalizeEdition,
  type Edition,
  type RawEdition,
} from '../types/edition.js'
import { DEFAULT_EDITIONS_DIR } from './integrity.js'

/**
 * Read every Edition JSON in the customer's editions directory.
 *
 * Returns a map keyed by edition version, with edition `1.5.1` at
 * key `"1.5.1"`, etc. Caller-provided helpers (`getCurrentEdition`,
 * `getEdition`) pick from the map by version string.
 *
 * Throws if the editions directory does not exist or if any of its
 * `.json` files cannot be parsed. Silent fallback would hide a
 * publishing bug; we'd rather fail the build.
 */
export function loadEditions(
  config: CustomerConfig,
): Readonly<Record<string, Edition>> {
  const dir = join(process.cwd(), config.editionsDir ?? DEFAULT_EDITIONS_DIR)

  const entries: Array<[string, Edition]> = []
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue
    // Drop the .json extension and validate the remainder looks like
    // a version. Proof siblings (.sha256, .sigstore, .ots) live in
    // the same directory and are filtered by extension above; this
    // is a defense-in-depth check for any future sibling we add.
    const version = name.slice(0, -'.json'.length)
    if (!/^\d+(?:\.\d+)+$/.test(version)) continue

    const raw = JSON.parse(
      readFileSync(join(dir, name), 'utf8'),
    ) as RawEdition
    entries.push([version, normalizeEdition(raw)])
  }

  // Sort the resulting map by descending version. Object key insertion
  // order is preserved in JS, so downstream `Object.keys()` walks
  // newest-first by default.
  entries.sort(([a], [b]) => compareVersions(b, a))

  return Object.fromEntries(entries)
}

/**
 * Look up a single edition by version. Returns null when missing.
 */
export function getEdition(
  editions: Readonly<Record<string, Edition>>,
  version: string,
): Edition | null {
  return editions[version] ?? null
}

/**
 * The customer's currently-published edition, per `config.currentEdition`.
 * Throws if the config points at a version that wasn't found on disk
 * — that's a publishing error and we'd rather fail the build than
 * silently render a stale edition.
 */
export function getCurrentEdition(
  config: CustomerConfig,
  editions: Readonly<Record<string, Edition>>,
): Edition {
  const ed = getEdition(editions, config.currentEdition)
  if (!ed) {
    throw new Error(
      `customer.config.ts declares currentEdition="${config.currentEdition}" ` +
        `but no matching JSON found in ${
          config.editionsDir ?? DEFAULT_EDITIONS_DIR
        }/`,
    )
  }
  return ed
}

/**
 * All known edition versions, newest-first. Used for the integrity
 * page's table and any "list all editions" UI.
 */
export function getAllEditionVersions(
  editions: Readonly<Record<string, Edition>>,
): string[] {
  return Object.keys(editions)
}

/**
 * Compare two dot-separated version strings. -1 if a < b, 0 if equal,
 * 1 if a > b. Padding-aware: "1.4" and "1.4.0" compare as equal.
 *
 * Duplicated from integrity.ts (private there). Lives here too so
 * loader doesn't import from integrity. Kept identical; if you change
 * the rule, change both.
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
