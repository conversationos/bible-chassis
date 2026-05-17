/**
 * Build canonical / Open Graph URLs against a customer's bible mount.
 *
 * Two URL surfaces, both driven by `CustomerConfig.domain`:
 *
 *   HUMAN-FACING (footer link, integrity-page citations, JSON-LD @id,
 *   portability copy):
 *     Uses `domain.canonical` — the customer's own domain. This is the
 *     URL the bible cites itself at in human-readable copy. Press
 *     citations point here.
 *
 *   SEO (<link rel="canonical">, og:url, og:image, twitter:image,
 *   metadataBase):
 *     Uses `domain.seoCanonical` when set, falling back to
 *     `domain.canonical` when not. This is the URL crawlers attribute
 *     authority to and share-cards resolve to.
 *
 * The split is for dual-branded customers. MiTL serves its bible at
 * both `mornings.live` (customer-fronted) and
 * `mornings.network/shows/mornings-in-the-lab/bible` (network mirror),
 * with the network mirror declared as the SEO canonical so authority
 * accrues at the network domain. Most customers will set only
 * `canonical` and inherit both surfaces from it.
 *
 * The customer's URLs are the SINGLE source of truth here. They come
 * from `CustomerConfig.domain.{canonical,seoCanonical}`, NOT from a
 * build-time env var. Reasons:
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
 * Customer repos use these helpers indirectly via chassis page
 * components, which pull from the customer's declared `CustomerConfig`.
 * Customer code rarely calls these directly.
 */

import type { CustomerConfig } from '../types/customer-config.js'

/**
 * Resolve a path to its absolute HUMAN-FACING canonical URL.
 *
 * Uses `config.domain.canonical` regardless of whether `seoCanonical`
 * is set. Callers: footer link, integrity-page host citations,
 * portability statements, JSON-LD @id, schema.org `url`.
 *
 * @param config The customer's chassis config.
 * @param path Route-relative path. Leading slash optional. Absolute URLs
 *             are passed through untouched.
 * @returns Absolute URL on the customer's canonical domain.
 *
 * Examples (config.domain.canonical = "https://bible.whatthetruck.live"):
 *   canonicalUrl(config, "/")                       → "https://bible.whatthetruck.live"
 *   canonicalUrl(config, "/edition/1.0.0")          → "https://bible.whatthetruck.live/edition/1.0.0"
 *   canonicalUrl(config, "integrity")               → "https://bible.whatthetruck.live/integrity"
 *   canonicalUrl(config, "https://example.com/x")   → "https://example.com/x" (pass-through)
 */
export function canonicalUrl(config: CustomerConfig, path: string): string {
  return joinUrl(canonicalRoot(config), path)
}

/**
 * Resolve a path to its absolute SEO-canonical URL.
 *
 * Uses `config.domain.seoCanonical` if set, otherwise falls back to
 * `config.domain.canonical`. Callers: `<link rel="canonical">`,
 * `og:url`, `og:image`, `twitter:image`, Next.js `metadataBase`.
 *
 * @param config The customer's chassis config.
 * @param path Route-relative path. Leading slash optional. Absolute URLs
 *             are passed through untouched.
 * @returns Absolute URL on the customer's SEO-canonical mount.
 *
 * Example (MiTL):
 *   seoCanonical = "https://mornings.network/shows/mornings-in-the-lab/bible"
 *   seoCanonicalUrl(config, "/edition/1.5.1")
 *     → "https://mornings.network/shows/mornings-in-the-lab/bible/edition/1.5.1"
 *
 * Example (single-host customer, no seoCanonical):
 *   canonical = "https://bible.whatthetruck.live"
 *   seoCanonicalUrl(config, "/edition/1.0.0")
 *     → "https://bible.whatthetruck.live/edition/1.0.0"
 */
export function seoCanonicalUrl(config: CustomerConfig, path: string): string {
  return joinUrl(seoCanonicalRoot(config), path)
}

/**
 * The customer's HUMAN-FACING canonical mount root, normalized.
 * Always uses `domain.canonical` regardless of `seoCanonical`.
 */
export function canonicalRoot(config: CustomerConfig): string {
  return stripTrailingSlash(config.domain.canonical)
}

/**
 * The customer's SEO-canonical mount root, normalized.
 * Returns `domain.seoCanonical` if set, otherwise `domain.canonical`.
 */
export function seoCanonicalRoot(config: CustomerConfig): string {
  return stripTrailingSlash(
    config.domain.seoCanonical ?? config.domain.canonical,
  )
}

function joinUrl(root: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  if (path === '/' || path === '') return root
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${root}${normalized}`
}

function stripTrailingSlash(s: string): string {
  return s.replace(/\/+$/, '')
}
