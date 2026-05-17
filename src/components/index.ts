/**
 * Component exports for the chassis components subpath.
 *
 * Customer repos import from `@conversationos/bible-chassis/components`
 * for the rendering surface. The Reader is the centerpiece; the
 * operational components (OperationalStrip, LiveBeat, LatestEpisodeCard)
 * are graceful-degradation client components that pull live data from
 * the ConversationOS public API.
 *
 * Usage in a customer repo (app/page.tsx, server component):
 *
 *   import { Reader, OperationalStrip } from '@conversationos/bible-chassis/components'
 *   import {
 *     getCurrentEdition, getEditionProvenance, loadEditions,
 *   } from '@conversationos/bible-chassis/build'
 *   import { config } from '../customer.config.js'
 *
 *   export default function HomePage() {
 *     const editions = loadEditions(config)
 *     const current = getCurrentEdition(config, editions)
 *     const prov = getEditionProvenance(config, current.edition)
 *     return (
 *       <>
 *         <OperationalStrip
 *           slug={config.live.slug}
 *           schedule={current.show.schedule}
 *           apiBase={config.live.apiBase}
 *         />
 *         <Reader config={config} edition={current} provenance={prov} />
 *       </>
 *     )
 *   }
 */

export { CorrectionsList } from './CorrectionsList.js'
export type { CorrectionsListProps } from './CorrectionsList.js'

export { LatestEpisodeCard } from './LatestEpisodeCard.js'
export type { LatestEpisodeCardProps } from './LatestEpisodeCard.js'

export { LiveBeat } from './LiveBeat.js'
export type { LiveBeatProps } from './LiveBeat.js'

export { OperationalStrip } from './OperationalStrip.js'
export type { OperationalStripProps } from './OperationalStrip.js'

export { Reader } from './Reader.js'
export type { ReaderProps } from './Reader.js'
