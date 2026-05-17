/**
 * Build-time helpers — public subpath `@conversationos/bible-chassis/build`.
 *
 * Customer repos import from here in their Next.js server components,
 * static-export build steps, and CLI scripts. Everything exported is
 * pure node/TS — no React.
 *
 * Usage in a customer repo (app/page.tsx, server component):
 *
 *   import {
 *     loadEditions,
 *     getCurrentEdition,
 *     getEditionProvenance,
 *   } from '@conversationos/bible-chassis/build'
 *   import { config } from '../customer.config.js'
 *
 *   export default function HomePage() {
 *     const editions = loadEditions(config)
 *     const current  = getCurrentEdition(config, editions)
 *     const prov     = getEditionProvenance(config, current.edition)
 *     return <Reader edition={current} provenance={prov} config={config} />
 *   }
 *
 * The `Reader` component lives in `@conversationos/bible-chassis/components`,
 * which lands in 0.2.0.
 */

export {
  // Asset + URL helpers
  asset,
  canonicalRoot,
  canonicalUrl,
  resolvePrefix,
  seoCanonicalRoot,
  seoCanonicalUrl,

  // Edition loader (build-time)
  getAllEditionVersions,
  getCurrentEdition,
  getEdition,
  loadEditions,

  // Integrity / provenance
  DEFAULT_EDITIONS_DIR,
  SIGNING_ISSUER,
  getEditionProvenance,
  resolveEditionsDir,
  resolveSigningIdentity,
  shortDigest,
  type EditionProvenance,
  type ProvenanceState,

  // Mint (pure Show Page → Edition mapper)
  composeSections,
  deriveAddress,
  deriveRuntime,
  deriveTagline,
  formatSchedule,
  formatTimeET,
  mintEdition,
  serializeEdition,
  type MintEditionArgs,
  type MintOverrides,
  type ShowPageInput,
} from '../lib/index.js'

export { signEditionWorkflow } from './sign-edition-workflow.js'
export type { SignEditionWorkflowResult } from './sign-edition-workflow.js'

export { syncPublicEditions } from './sync-public-editions.js'
export type { SyncPublicEditionsResult } from './sync-public-editions.js'
