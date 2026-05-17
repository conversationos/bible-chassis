/**
 * Internal lib re-exports for the chassis build subpath.
 *
 * Customer repos import from `@conversationos/bible-chassis/build`,
 * which re-exports this module. Direct imports from `/lib/*` are
 * undocumented and may be reorganized in minor releases — call sites
 * should go through the documented subpaths (`./build`, `./types`).
 */

export {
  canonicalRoot,
  canonicalUrl,
  seoCanonicalRoot,
  seoCanonicalUrl,
} from './canonical.js'
export { asset, resolvePrefix } from './asset.js'
export {
  DEFAULT_EDITIONS_DIR,
  SIGNING_ISSUER,
  getEditionProvenance,
  resolveEditionsDir,
  resolveSigningIdentity,
  shortDigest,
  type EditionProvenance,
  type ProvenanceState,
} from './integrity.js'
export {
  getAllEditionVersions,
  getCurrentEdition,
  getEdition,
  loadEditions,
} from './edition-loader.js'

export * from './mint/index.js'
