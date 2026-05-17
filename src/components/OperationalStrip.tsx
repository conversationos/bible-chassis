/**
 * OperationalStrip — one strip, two halves.
 *
 *   Left half:  heartbeat (what's happening now / next).
 *   Right half: latest published episode (what just happened).
 *
 * Replaces the older two stacked aside elements (LiveBeat +
 * LatestEpisodeCard, which still ship as standalone building blocks
 * for customers who want them) that competed for vertical real
 * estate with the masthead. Same data, same hooks, same trust class
 * — one row.
 *
 * TRUST CLASS
 *
 * Single "Live measurement" eyebrow. Single "updated Ns ago" tag (we
 * surface the freshest of the two fetches so it doesn't lie). Cool
 * steel-blue accent stays distinct from the canonical Edition.
 *
 * GRACEFUL FAILURE
 *
 * Each half renders independently. If only one of the two APIs is
 * reachable, that half renders and the other is skipped. If neither
 * is reachable, the strip renders nothing — better than nothing,
 * and never a confusing skeleton.
 *
 * The strip is also the chassis's PORTABILITY DEGRADATION POINT
 * (see Phase 5 RFC §4.1). When a customer exits the ConversationOS
 * platform, the live API may not be reachable. In that case the
 * strip silently goes away. The bible itself is unaffected; only
 * the live measurement band disappears.
 */

'use client'

import {
  formatCountdown,
  formatEpisodeDate,
  useLatestEpisode,
  useLiveState,
} from '../lib/live.js'

function fmtAgo(seconds: number): string {
  if (seconds < 60) return `${seconds}s ago`
  return `${Math.floor(seconds / 60)}m ago`
}

export interface OperationalStripProps {
  slug: string
  schedule: string
  /** Optional API base. Defaults to the chassis's DEFAULT_LIVE_API_BASE. */
  apiBase?: string
}

export function OperationalStrip({
  slug,
  schedule,
  apiBase,
}: OperationalStripProps) {
  const live = useLiveState({ slug, schedule, apiBase })
  const ep = useLatestEpisode({ slug, apiBase })

  if (!live && !ep) return null

  // Single "updated" tag — show the FRESHEST of the two fetches so
  // we never claim something is more recent than it is.
  const updatedSeconds = (() => {
    if (live && ep)
      return Math.min(live.lastUpdatedSeconds, ep.lastUpdatedSeconds)
    if (live) return live.lastUpdatedSeconds
    if (ep) return ep.lastUpdatedSeconds
    return 0
  })()

  const watchHref =
    ep && ep.youtubeVideoId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(ep.youtubeVideoId)}`
      : null

  return (
    <aside
      className="op-strip"
      aria-live="polite"
      aria-label="Show broadcast state and latest episode"
    >
      <div className="op-strip__inner">
        <span className="op-strip__eyebrow">Live measurement</span>

        {/* LEFT HALF — heartbeat */}
        {live && (
          <div className="op-strip__half op-strip__half--live">
            {live.kind === 'live' && (
              <>
                <span className="op-strip__dot" aria-hidden="true" />
                <span className="op-strip__label">ON AIR</span>
                {live.episodeNumber != null && (
                  <>
                    <span className="op-strip__sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="op-strip__episode">
                      EP #{live.episodeNumber}
                    </span>
                  </>
                )}
                {live.episodeTitle && (
                  <>
                    <span className="op-strip__sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="op-strip__title">{live.episodeTitle}</span>
                  </>
                )}
                <span className="op-strip__sep" aria-hidden="true">
                  ·
                </span>
                <span className="op-strip__minutes">
                  {live.minutesIn} min in
                </span>
              </>
            )}
            {live.kind === 'countdown' && (
              <>
                <span className="op-strip__label op-strip__label--soon">
                  Next show in
                </span>
                <span className="op-strip__countdown" aria-label="countdown">
                  {formatCountdown(live.msToAir)}
                </span>
              </>
            )}
            {live.kind === 'off-air' && (
              <>
                <span className="op-strip__label op-strip__label--quiet">
                  Next show
                </span>
                <span className="op-strip__sep" aria-hidden="true">
                  ·
                </span>
                <span className="op-strip__next">{live.nextLabel}</span>
              </>
            )}
          </div>
        )}

        {/* DIVIDER — only when both halves are present */}
        {live && ep && (
          <span className="op-strip__divider" aria-hidden="true" />
        )}

        {/* RIGHT HALF — latest episode (tight: EP # + title + Watch).
            No "Latest" label — the eyebrow above already carries the
            trust class. Date and streak are deliberately off-strip:
            the strip is for "now" + the one-line link to "what just
            happened." Longer-form stats belong on the cover spread,
            not crowding the operational band. */}
        {ep && (
          <div className="op-strip__half op-strip__half--latest">
            <span className="op-strip__episode">
              EP #{ep.number.toLocaleString()}
            </span>
            <span className="op-strip__sep" aria-hidden="true">
              ·
            </span>
            <span className="op-strip__title" title={ep.title}>
              {ep.title}
            </span>
            {watchHref && (
              <>
                <span className="op-strip__sep" aria-hidden="true">
                  ·
                </span>
                <a
                  className="op-strip__watch"
                  href={watchHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Watch →
                </a>
              </>
            )}
          </div>
        )}

        <span className="op-strip__updated">
          updated {fmtAgo(updatedSeconds)}
        </span>
      </div>
    </aside>
  )
}
