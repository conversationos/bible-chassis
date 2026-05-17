/**
 * LatestEpisodeCard — the "what just happened" module.
 *
 * Sits beside the LiveBeat (or inside the OperationalStrip) to
 * complete the operational picture above the masthead. Where LiveBeat
 * shows what's about to happen / what's happening NOW, this shows
 * what just happened.
 *
 *   LATEST EPISODE · EP #3047 · "If Your Wife Leaves..."
 *   Thu · May 14 · 758 weekday streak · Watch →
 *
 * TRUST CLASS
 *
 * Same as LiveBeat: operational measurement, not signed Edition
 * content. The "Latest episode" / "updated Ns ago" treatment keeps
 * the trust class visually distinct from the canonical Edition.
 *
 * GRACEFUL FAILURE
 *
 * If the API is unreachable, useLatestEpisode() returns null and
 * this component renders nothing. The bible is unaffected.
 */

'use client'

import { formatEpisodeDate, useLatestEpisode } from '../lib/live.js'

export interface LatestEpisodeCardProps {
  slug: string
  /** Optional API base. Defaults to the chassis's DEFAULT_LIVE_API_BASE. */
  apiBase?: string
}

export function LatestEpisodeCard({ slug, apiBase }: LatestEpisodeCardProps) {
  const ep = useLatestEpisode({ slug, apiBase })
  if (!ep) return null

  const dateLabel = formatEpisodeDate(ep.airDate, ep.dayOfWeek)
  const streakLabel =
    ep.streakCount != null && ep.streakCount > 0
      ? `${ep.streakCount.toLocaleString()} weekday streak`
      : null
  const watchHref = ep.youtubeVideoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(ep.youtubeVideoId)}`
    : null

  return (
    <aside className="latest-ep" aria-label="Latest published episode">
      <div className="latest-ep__inner">
        <span className="latest-ep__eyebrow">Latest episode</span>
        <div className="latest-ep__row">
          <span className="latest-ep__label">
            EP #{ep.number.toLocaleString()}
          </span>
          <span className="latest-ep__sep" aria-hidden="true">
            ·
          </span>
          <span className="latest-ep__title">{ep.title}</span>
        </div>
        <div className="latest-ep__meta">
          {dateLabel && <span className="latest-ep__date">{dateLabel}</span>}
          {streakLabel && (
            <>
              {dateLabel && (
                <span className="latest-ep__sep" aria-hidden="true">
                  ·
                </span>
              )}
              <span className="latest-ep__streak">{streakLabel}</span>
            </>
          )}
          {watchHref && (
            <>
              <span className="latest-ep__sep" aria-hidden="true">
                ·
              </span>
              <a
                className="latest-ep__watch"
                href={watchHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Watch →
              </a>
            </>
          )}
        </div>
        <span className="latest-ep__updated">
          updated{' '}
          {ep.lastUpdatedSeconds < 60
            ? `${ep.lastUpdatedSeconds}s ago`
            : `${Math.floor(ep.lastUpdatedSeconds / 60)}m ago`}
        </span>
      </div>
    </aside>
  )
}
