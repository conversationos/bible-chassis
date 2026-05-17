/**
 * Page-component exports for the chassis pages subpath.
 *
 * Customer repos import from `@conversationos/bible-chassis/pages`
 * for the route-shaped page components. Each component does its own
 * data loading internally — customer route files are 5-line wrappers
 * that just pass the `config` (and, for [version] routes, the
 * `version` param).
 *
 * Routes the chassis emits:
 *
 *   app/page.tsx                                    → ChassisHomePage
 *   app/edition/[version]/page.tsx                  → ChassisEditionPage
 *   app/edition/[version]/corrections/page.tsx      → ChassisCorrectionsPage
 *   app/integrity/page.tsx                          → ChassisIntegrityPage
 *
 * Customers with pre-chassis legacy URLs (currently MiTL only) can
 * additionally wire `/issue/[version]` redirects via their
 * `next.config.mjs`. The chassis does not emit `/legacy/page.tsx`
 * because that route's content is customer-specific (founding story,
 * founder bio, etc.) and stays in the customer's own app/.
 *
 * For `generateStaticParams` in [version] routes, customer repos
 * import the matching helper from this module.
 */

export { ChassisHomePage } from './ChassisHomePage.js'
export type { ChassisHomePageProps } from './ChassisHomePage.js'

export {
  ChassisEditionPage,
  buildEditionStaticParams,
} from './ChassisEditionPage.js'
export type { ChassisEditionPageProps } from './ChassisEditionPage.js'

export { ChassisCorrectionsPage } from './ChassisCorrectionsPage.js'
export type { ChassisCorrectionsPageProps } from './ChassisCorrectionsPage.js'

export { ChassisIntegrityPage } from './ChassisIntegrityPage.js'
export type { ChassisIntegrityPageProps } from './ChassisIntegrityPage.js'
