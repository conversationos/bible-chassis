/**
 * Build canonical / Open Graph URLs against a customer's bible mount.
 *
 * Every bible page emits `<link rel="canonical">` and `og:url` headers
 * that must point at the customer's canonical domain — the URL press
 * cites, the URL crawlers attribute authority to, the URL share-cards
 * resolve to.
 *
 * The customer's canonical domain is the SINGLE source of truth here.
 * It comes from `CustomerConfig.domain.canonical`, NOT from a build-
 * time env var. Reasons:
 *
 *   1. Multi-customer chassis: each customer's bible has a different
 *      canonical domain. Env vars are global; configs are per-build.
 *   2. Portability: when a customer exits, they may change domains.
 *      A `customer.config.ts` change is one commit; chasing env-var
 *      drift across CI/Vercel/local is many.
 *   3. Determinism: the canonical URL of a built artifact should be
 *      derivable from its repo contents alone, with no environmental
 *      input. Same commit + same node → same canonical URLs.
 *
 * Customer repos use this helper indirectly via chassis page
 * components, which pull `config.domain.canonical` from the customer's
 * declared `CustomerConfig`. Customer code rarely calls this directly.
 */

import type { CustomerConfig } from '../types/customer-config.js'

/**
 * Resolve a path to its absolute canonical URL.
 *
 * @param config The customer's chassis config. Drives the host prefix.
 * @param path Route-relative path. Leading slash optional. Absolute URLs
 *             are passed through untouched (so callers can mix-and-match
 *             when composing JSON-LD or feeds).
 * @returns Absolute URL on the customer's canonical domain.
 *
 * Examples (config.domain.canonical = "https://bible.whatthetruck.live"):
 *   canonicalUrl(config, "/")                       → "https://bible.whatthetruck.live"
 *   canonicalUrl(config, "/edition/1.0.0")          → "https://bible.whatthetruck.live/edition/1.0.0"
 *   canonicalUrl(config, "integrity")               → "https://bible.whatthetruck.live/integrity"
 *   canonicalUrl(config, "https://example.com/x")   → "https://example.com/x" (pass-through)
 */
export function canonicalUrl(config: CustomerConfig, path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  const root = stripTrailingSlash(config.domain.canonical)
  if (path === '/' || path === '') return root
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${root}${normalized}`
}

/**
 * The customer's canonical mount root, normalized (no trailing slash).
 * Convenience for callers that need just the host prefix.
 */
export function canonicalRoot(config: CustomerConfig): string {
  return stripTrailingSlash(config.domain.canonical)
}

function stripTrailingSlash(s: string): string {
  return s.replace(/\/+$/, '')
}
