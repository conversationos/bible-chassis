/**
 * LiveBeat — the heartbeat module above the masthead.
 *
 * Three honest states:
 *
 *   LIVE       ● ON AIR · EP #N · "Episode title" · 23 min in
 *   COUNTDOWN  Next show in HH:MM:SS  (when target is < 1h away)
 *   OFF-AIR    Next show · Friday at 8:00 AM ET
 *
 * TRUST CLASS
 *
 * This module renders OPERATIONAL data, not canonical signed Edition
 * content. Visual treatment is deliberately distinct from the rest of
 * the bible — "Live measurement" eyebrow, cooler accent than the
 * brand color, a small pulsing dot when on air. Press citing the
 * bible should never confuse this for a claim from the signed Edition.
 *
 * GRACEFUL FAILURE
 *
 * If the live API is unreachable, useLiveState() returns null and
 * this component renders absolutely nothing. The page is unaffected.
 * That is intentional and load-bearing: a flaky live indicator
 * degrades the trust statement more than its absence.
 *
 * The chassis variant of `OperationalStrip` is what most customers
 * use today. This standalone `LiveBeat` is preserved as a building
 * block for customers who want the heartbeat without the latest-
 * episode card.
 */

'use client'

import { formatCountdown, useLiveState } from '../lib/live.js'

export interface LiveBeatProps {
  /** Show slug, e.g. "mornings-in-the-lab". */
  slug: string
  /** Human-readable schedule string. e.g. "Mon–Fri · 8:00 AM ET". */
  schedule: string
  /** Optional API base. Defaults to the chassis's DEFAULT_LIVE_API_BASE. */
  apiBase?: string
}

export function LiveBeat({ slug, schedule, apiBase }: LiveBeatProps) {
  const state = useLiveState({ slug, schedule, apiBase })
  if (!state) return null

  return (
    <aside
      className="live-beat"
      aria-live="polite"
      aria-label="Show broadcast state"
    >
      <div className="live-beat__inner">
        <span className="live-beat__eyebrow">Live measurement</span>
        {state.kind === 'live' && (
          <div className="live-beat__row">
            <span className="live-beat__dot" aria-hidden="true" />
            <span className="live-beat__label">ON AIR</span>
            {state.episodeNumber != null && (
              <>
                <span className="live-beat__sep" aria-hidden="true">
                  ·
                </span>
                <span className="live-beat__episode">
                  EP #{state.episodeNumber}
                </span>
              </>
            )}
            {state.episodeTitle && (
              <>
                <span className="live-beat__sep" aria-hidden="true">
                  ·
                </span>
                <span className="live-beat__title">{state.episodeTitle}</span>
              </>
            )}
            <span className="live-beat__sep" aria-hidden="true">
              ·
            </span>
            <span className="live-beat__minutes">{state.minutesIn} min in</span>
          </div>
        )}
        {state.kind === 'countdown' && (
          <div className="live-beat__row">
            <span className="live-beat__label live-beat__label--soon">
              Next show in
            </span>
            <span className="live-beat__countdown" aria-label="countdown">
              {formatCountdown(state.msToAir)}
            </span>
          </div>
        )}
        {state.kind === 'off-air' && (
          <div className="live-beat__row">
            <span className="live-beat__label live-beat__label--quiet">
              Next show
            </span>
            <span className="live-beat__sep" aria-hidden="true">
              ·
            </span>
            <span className="live-beat__next">{state.nextLabel}</span>
          </div>
        )}
        <span className="live-beat__updated">
          updated{' '}
          {state.lastUpdatedSeconds < 60
            ? `${state.lastUpdatedSeconds}s ago`
            : `${Math.floor(state.lastUpdatedSeconds / 60)}m ago`}
        </span>
      </div>
    </aside>
  )
}
