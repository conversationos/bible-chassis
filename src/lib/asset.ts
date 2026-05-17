/**
 * Resolve a static-asset path against the build's asset prefix.
 *
 * Edition JSON references assets like "/show/cast-keith.jpg" — paths
 * relative to the static export root. When the bible is served at a
 * fully customer-owned domain those paths resolve correctly without
 * any rewriting. But during specific deploy topologies (e.g. a build
 * artifact at <slug>-bible.vercel.app fronted by a customer domain
 * with no rewriting, or a network mirror that proxies HTML but not
 * `/show/*`), the asset paths in JSON content can end up requested
 * against the wrong host.
 *
 * Next's `assetPrefix` correctly rewrites references it owns
 * (`/_next/static/*`). It does NOT rewrite arbitrary string paths
 * coming from JSON content. This helper does.
 *
 * The asset prefix comes from `CustomerConfig.domain.buildArtifact`
 * when set, OR the env var `NEXT_PUBLIC_ASSET_PREFIX` (legacy /
 * dev-tooling), with config taking precedence. When neither is set,
 * paths pass through unchanged — correct for the common case where
 * the canonical domain hosts the static export directly.
 */

import type { CustomerConfig } from '../types/customer-config.js'

/**
 * Resolve an asset path. Returns the path unchanged if no prefix is
 * configured; otherwise prepends the prefix.
 *
 * @param config The customer's chassis config.
 * @param path  Asset path. Leading slash optional. Absolute URLs
 *              (http://, https://, data:) and protocol-relative
 *              (//host/path) are passed through untouched.
 *
 * Returns "" for falsy inputs so call sites with conditional rendering
 * don't need to nullcheck before passing through.
 */
export function asset(
  config: CustomerConfig,
  path: string | undefined | null,
): string {
  if (!path) return ''
  if (/^(https?:|data:|\/\/)/i.test(path)) return path

  const prefix = resolvePrefix(config)
  if (!prefix) return path

  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${prefix}${normalized}`
}

/**
 * Asset prefix in effect for this config. Customer config wins over
 * env var; both are stripped of trailing slashes.
 */
export function resolvePrefix(config: CustomerConfig): string {
  const fromConfig = config.domain.buildArtifact
  if (fromConfig) return stripTrailingSlash(fromConfig)

  const fromEnv = (
    (typeof process !== 'undefined' &&
      process.env?.NEXT_PUBLIC_ASSET_PREFIX) ||
    ''
  ).trim()
  if (fromEnv) return stripTrailingSlash(fromEnv)

  return ''
}

function stripTrailingSlash(s: string): string {
  return s.replace(/\/+$/, '')
}
