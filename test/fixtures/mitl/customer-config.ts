/**
 * MiTL's CustomerConfig as it will look once MiTL adopts the chassis.
 *
 * This file is a TEST FIXTURE. It is the contract the chassis must
 * preserve when MiTL transitions from the pre-chassis Reader to the
 * @conversationos/bible-chassis Reader. The byte-identical regression
 * suite uses this config to render every published MiTL Edition; the
 * resulting HTML must match the legacy Reader's output closely enough
 * that no MiTL reader notices the transition.
 *
 * Notes
 *
 * - `domain.canonical` is "https://mornings.live". MiTL has both the
 *   bare domain (the bible's canonical home) and a network mirror at
 *   mornings.network/shows/mornings-in-the-lab/bible. The canonical
 *   URL used in <link rel="canonical"> and OG cards is mornings.live.
 * - `signing.repo` and `signing.workflow` preserve the legacy MiTL
 *   identity. The Sigstore signatures already in Rekor for editions
 *   1.4 through 1.4.3 verify against:
 *     https://github.com/morningsinthelab/mornings-live/.github/workflows/sign-issue.yml@refs/heads/main
 *   That identity cannot change for already-signed editions.
 * - `editionsDir` is "data/issues" (not the chassis default
 *   "data/editions"). MiTL keeps its byte-stable signed-history path.
 * - `legacy.issueRoute` and `legacy.publicIssuesPath` are both true:
 *   `/issue/<v>` URLs redirect to `/edition/<v>`, and
 *   `/issues/<v>.json` is the served mirror path the verifier cites.
 * - `live.apiBase` is the production ConversationOS host. After MiTL
 *   exits the platform (if ever), this gets set to '' or omitted
 *   and the OperationalStrip silently goes away.
 */

import type { CustomerConfig } from '../../../src/types/customer-config.js'

export const MITL_CONFIG: CustomerConfig = {
  slug: 'mornings-in-the-lab',
  currentEdition: '1.5.1',
  editionsDir: 'data/issues',
  brand: {
    name: 'Mornings in the Lab',
    fullTitle: 'Mornings in the Lab with Keith, Jon & Friends',
    tagline:
      'The only daily live morning show built for ambitious Gen X men 30–55 who want signal over noise before the world starts pulling them in every direction.',
    primaryColor: '#ffd400',
    colophon:
      'An edition of the Mornings in the Lab Show System of Record. Canonical, dated, archived. Set in Oswald and Inter. Edited by Keith.',
  },
  domain: {
    canonical: 'https://mornings.live',
  },
  signing: {
    repo: 'morningsinthelab/mornings-live',
    workflow: 'sign-issue.yml',
    branch: 'main',
  },
  live: {
    slug: 'mornings-in-the-lab',
    apiBase: 'https://app.conversationos.live',
  },
  legacy: {
    issueRoute: true,
    publicIssuesPath: true,
  },
}
