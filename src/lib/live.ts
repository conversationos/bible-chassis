/**
 * Live-state hooks for a customer bible's OperationalStrip / LiveBeat.
 *
 * Originally written for `mornings.live` against a hardcoded
 * `process.env.NEXT_PUBLIC_LIVE_API_BASE`. The chassis version is
 * parameterized: callers pass `apiBase` and `slug` as hook options,
 * with the values typically sourced from `CustomerConfig.live`. This
 * way a customer who exits the platform can repoint their bible at
 * their own preserved API (or omit the strip entirely) without code
 * changes to the chassis.
 *
 * The bible itself is a static export — pages are pre-rendered at
 * deploy time from /data/issues/*.json and signed at the same time.
 * Live data is operational measurement layered on top of the frozen
 * canonical artifact. It is NEVER part of the signed Issue.
 *
 * This module is the client-side seam between the static page and
 * the conversationos public API. It does three things:
 *
 *   1. Calls /public/v1/shows/:slug/live with a tight cache budget.
 *   2. Tolerates failure absolutely — if the API is unreachable or
 *      returns garbage, useLiveState() returns null and the
 *      LiveBeat module renders nothing. The bible is unaffected.
 *   3. Computes a "next show" target from the static schedule so
 *      pre-show countdowns work even when the operator hasn't
 *      explicitly clicked Go Live yet.
 *
 * NOT signed. Operational only. See PROVENANCE.md.
 */

"use client";

import { useEffect, useRef, useState } from "react";

// ─── Config ────────────────────────────────────────────────────────────

/**
 * Default base URL when a hook caller doesn't pass one. Matches the
 * legacy MiTL default so a customer who upgrades from the pre-chassis
 * publishing path keeps fetching the same endpoints.
 */
export const DEFAULT_LIVE_API_BASE = 'https://app.conversationos.live'

/** Live state polling cadence. The API caches for 5s with SWR=10. A 30s
 *  client poll is well above the cache TTL so we stay nimble without
 *  hammering the edge. */
const POLL_MS = 30_000;

/** Local-clock tick cadence for the countdown render. Independent of
 *  the API poll. We don't need to refetch state to count down to the
 *  next show; we just re-render. */
const TICK_MS = 1_000;

// ─── Types ─────────────────────────────────────────────────────────────

export type LiveStateApi = {
  _trustClass: "live-measurement";
  show: { slug: string; name: string };
  state: "live" | "off-air";
  episode: { id: number; number: number | null; title: string | null } | null;
  startedAt: string | null;
  lastUpdated: string;
  _degraded?: boolean;
};

export type LiveStateUi =
  | {
      kind: "live";
      episodeNumber: number | null;
      episodeTitle: string | null;
      minutesIn: number;
      lastUpdatedSeconds: number;
    }
  | {
      kind: "countdown";
      target: Date;
      msToAir: number;
      lastUpdatedSeconds: number;
    }
  | {
      kind: "off-air";
      target: Date | null;
      nextLabel: string;
      lastUpdatedSeconds: number;
    };

// ─── Schedule arithmetic ───────────────────────────────────────────────
//
// The schedule on the bible is a human-readable string like
// "Mon–Fri · 8:00 AM ET". We parse it once and surface a Date for the
// next air time. ET = America/New_York; we handle DST by computing
// the offset from a probe date for the target day, the same way the
// operator app does in companion/src/lib/broadcast.ts.

const SHORT_DAY = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function parseSchedule(schedule: string): {
  daysOfWeek: number[]; // 0..6
  hour24: number;
  minute: number;
} | null {
  if (!schedule) return null;
  const s = schedule.toLowerCase();
  // Time
  const timeMatch = s.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (!timeMatch) return null;
  let hour = parseInt(timeMatch[1]!, 10);
  const minute = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
  const isPm = timeMatch[3] === "pm";
  if (isPm && hour < 12) hour += 12;
  if (!isPm && hour === 12) hour = 0;

  // Days: "mon–fri" or "monday – friday" etc.
  let daysOfWeek: number[] = [];
  const rangeMatch = s.match(/(mon|tue|wed|thu|fri|sat|sun)\w*\s*[-\u2013\u2014]\s*(mon|tue|wed|thu|fri|sat|sun)\w*/);
  if (rangeMatch) {
    const a = SHORT_DAY.indexOf(rangeMatch[1]!.slice(0, 3));
    const b = SHORT_DAY.indexOf(rangeMatch[2]!.slice(0, 3));
    if (a >= 0 && b >= 0) {
      if (a <= b) for (let i = a; i <= b; i++) daysOfWeek.push(i);
      else {
        for (let i = a; i < 7; i++) daysOfWeek.push(i);
        for (let i = 0; i <= b; i++) daysOfWeek.push(i);
      }
    }
  } else if (/daily|every\s+day/.test(s)) {
    daysOfWeek = [0, 1, 2, 3, 4, 5, 6];
  } else if (/weekday|weekdays/.test(s)) {
    daysOfWeek = [1, 2, 3, 4, 5];
  } else {
    // No day specifier — default to weekdays.
    daysOfWeek = [1, 2, 3, 4, 5];
  }

  return { daysOfWeek, hour24: hour, minute };
}

/**
 * Compute the next air-time Date for a given schedule string, in
 * America/New_York time. Returns a Date in the user's local timezone
 * representing the same wall moment in ET as the target.
 *
 * Approach: probe a Date in ET for the candidate day, derive the
 * UTC offset for that day (handles DST), and assemble. Keeps the
 * math honest without pulling in a tz library.
 */
export function nextAirDateFromSchedule(schedule: string, now: Date = new Date()): Date | null {
  const parsed = parseSchedule(schedule);
  if (!parsed) return null;
  const { daysOfWeek, hour24, minute } = parsed;
  if (!daysOfWeek.length) return null;

  // Try today and the next 7 days; return the earliest future match.
  for (let i = 0; i <= 7; i++) {
    const cand = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    const candDayInEt = parseInt(
      cand.toLocaleString("en-US", {
        timeZone: "America/New_York",
        weekday: "short",
      }).split(",")[0] ? "" : "0",
      10,
    );
    // The simpler approach: derive the weekday in ET from candidate.
    const weekdayShort = cand.toLocaleDateString("en-US", {
      timeZone: "America/New_York",
      weekday: "short",
    }).toLowerCase().slice(0, 3);
    const dayIndex = SHORT_DAY.indexOf(weekdayShort);
    if (dayIndex < 0) continue;
    if (!daysOfWeek.includes(dayIndex)) continue;

    // Build the candidate moment in ET, then convert to a UTC-instant Date.
    const isoDateInEt = cand.toLocaleDateString("en-CA", {
      timeZone: "America/New_York",
    }); // "YYYY-MM-DD"
    const target = new Date(
      `${isoDateInEt}T${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`,
    );
    // The above is parsed in the local TZ. We want it in ET. Compute
    // the offset for that ET wall moment.
    const etOffsetMs = etOffsetForWallTime(isoDateInEt, hour24, minute);
    const targetUtcMs = Date.parse(
      `${isoDateInEt}T${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`,
    ) - etOffsetMs;
    const target2 = new Date(targetUtcMs);
    if (target2.getTime() > now.getTime()) return target2;
  }
  return null;
}

/**
 * Compute the UTC offset (in milliseconds) for a given ET wall-time.
 * Handles DST transitions correctly by using Intl.DateTimeFormat with
 * the America/New_York timeZone.
 */
function etOffsetForWallTime(isoDate: string, hour24: number, minute: number): number {
  // Probe: create a candidate UTC instant for the wall time as if it
  // were UTC, then ask Intl what wall time that is in ET. The
  // difference is the offset.
  const probeUtc = new Date(
    `${isoDate}T${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`,
  );
  const etParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(probeUtc);
  const get = (t: string) => parseInt(etParts.find((p) => p.type === t)?.value || "0", 10);
  const etYear = get("year");
  const etMonth = get("month");
  const etDay = get("day");
  const etHour = get("hour");
  const etMinute = get("minute");
  const probeEtAsUtc = Date.UTC(etYear, etMonth - 1, etDay, etHour, etMinute);
  // probeEtAsUtc = probeUtc + offset, so offset = probeEtAsUtc - probeUtc.getTime()
  return probeEtAsUtc - probeUtc.getTime();
}

// ─── Hook ──────────────────────────────────────────────────────────────

/**
 * useLiveState — single hook the LiveBeat component reads from.
 *
 * Behavior contract:
 *   - Returns null until the first successful response. The UI MUST
 *     render nothing during this window (do not flash an off-air
 *     state while we're loading; that looks broken).
 *   - On every poll, swaps the cached state. If a poll fails, the
 *     last good state remains visible (graceful staleness).
 *   - On window focus, refetches immediately so a backgrounded tab
 *     coming back to life shows current state, not stale state.
 *   - The countdown is a local clock tick, not an API call.
 *
 * Configuration: pass the schedule string from the canonical issue
 * JSON. The hook uses it to compute the countdown target when the
 * API reports off-air.
 */
export function useLiveState(opts: {
  slug: string
  schedule: string
  /** Optional. Defaults to DEFAULT_LIVE_API_BASE. */
  apiBase?: string
}): LiveStateUi | null {
  const apiBase = (opts.apiBase ?? DEFAULT_LIVE_API_BASE).replace(/\/+$/, '')
  const [api, setApi] = useState<LiveStateApi | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const mounted = useRef(true);

  // Initial fetch + polling.
  useEffect(() => {
    mounted.current = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    async function fetchOnce() {
      try {
        const url = `${apiBase}/public/v1/shows/${encodeURIComponent(opts.slug)}/live`;
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) return; // keep last good state
        const data = (await r.json()) as LiveStateApi;
        if (!mounted.current) return;
        if (data && data._trustClass === "live-measurement") {
          setApi(data);
        }
      } catch {
        // swallow; staleness is the graceful failure mode.
      }
    }

    fetchOnce();
    pollTimer = setInterval(fetchOnce, POLL_MS);
    const onFocus = () => fetchOnce();
    window.addEventListener("focus", onFocus);

    return () => {
      mounted.current = false;
      if (pollTimer) clearInterval(pollTimer);
      window.removeEventListener("focus", onFocus);
    };
  }, [opts.slug]);

  // Local clock tick for countdown rendering.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  if (!api) return null;

  const lastUpdated = new Date(api.lastUpdated).getTime();
  const lastUpdatedSeconds = Math.max(0, Math.floor((now.getTime() - lastUpdated) / 1000));

  if (api.state === "live") {
    const startedAt = api.startedAt ? new Date(api.startedAt).getTime() : now.getTime();
    const minutesIn = Math.max(0, Math.floor((now.getTime() - startedAt) / 60_000));
    return {
      kind: "live",
      episodeNumber: api.episode?.number ?? null,
      episodeTitle: api.episode?.title ?? null,
      minutesIn,
      lastUpdatedSeconds,
    };
  }

  // off-air branch
  const target = nextAirDateFromSchedule(opts.schedule, now);
  const msToAir = target ? target.getTime() - now.getTime() : Infinity;
  if (target && msToAir <= 60 * 60 * 1000 && msToAir > 0) {
    return { kind: "countdown", target, msToAir, lastUpdatedSeconds };
  }
  return {
    kind: "off-air",
    target,
    nextLabel: target ? formatNextLabel(target) : opts.schedule,
    lastUpdatedSeconds,
  };
}

// ─── Formatting ────────────────────────────────────────────────────────

function formatNextLabel(target: Date): string {
  const opts: Intl.DateTimeFormatOptions = {
    timeZone: "America/New_York",
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  };
  const fmt = new Intl.DateTimeFormat("en-US", opts).format(target);
  // "Friday, 8:00 AM" → "Friday at 8:00 AM ET"
  return `${fmt.replace(",", " at")} ET`;
}

export function formatCountdown(msToAir: number): string {
  const total = Math.max(0, Math.floor(msToAir / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

// ─── Latest episode ───────────────────────────────────────────────────
//
// Powers the <LatestEpisodeCard> module. Distinct from useLiveState
// in purpose: that hook tracks "what's about to happen / what's
// happening NOW"; this one tracks "what just happened."
//
// Cache cadence: episodes don't change after publication, so we
// poll every 5 minutes (lower frequency than LiveBeat's 30s) and
// refetch on window focus.

const LATEST_EP_POLL_MS = 5 * 60 * 1000;

export type LatestEpisodeApi = {
  _trustClass: "live-measurement";
  show: { slug: string; name: string };
  episode: null | {
    number: number;
    title: string;
    airDate: string | null;
    dayOfWeek: string | null;
    thumbnailUrl: string | null;
    youtubeVideoId: string | null;
  };
  streak: null | { weekdayCount: number; firstEpisodeAirDate: string | null };
  lastUpdated: string;
  _degraded?: boolean;
};

export type LatestEpisodeUi = {
  number: number;
  title: string;
  airDate: string | null;
  dayOfWeek: string | null;
  thumbnailUrl: string | null;
  youtubeVideoId: string | null;
  streakCount: number | null;
  lastUpdatedSeconds: number;
};

export function useLatestEpisode(opts: {
  slug: string
  /** Optional. Defaults to DEFAULT_LIVE_API_BASE. */
  apiBase?: string
}): LatestEpisodeUi | null {
  const apiBase = (opts.apiBase ?? DEFAULT_LIVE_API_BASE).replace(/\/+$/, '')
  const [api, setApi] = useState<LatestEpisodeApi | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const mounted = useRef(true);

  // Initial fetch + low-frequency polling.
  useEffect(() => {
    mounted.current = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    async function fetchOnce() {
      try {
        const url = `${apiBase}/public/v1/shows/${encodeURIComponent(opts.slug)}/latest-episode`;
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) return;
        const data = (await r.json()) as LatestEpisodeApi;
        if (!mounted.current) return;
        if (data && data._trustClass === "live-measurement") setApi(data);
      } catch {
        // Swallow; staleness is the graceful failure mode.
      }
    }

    fetchOnce();
    pollTimer = setInterval(fetchOnce, LATEST_EP_POLL_MS);
    const onFocus = () => fetchOnce();
    window.addEventListener("focus", onFocus);

    return () => {
      mounted.current = false;
      if (pollTimer) clearInterval(pollTimer);
      window.removeEventListener("focus", onFocus);
    };
  }, [opts.slug]);

  // Local clock tick so the "updated Ns ago" indicator stays fresh
  // even between API polls. Lower frequency than LiveBeat (10s vs
  // 1s) because we don't render anything that needs sub-second
  // precision here.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(id);
  }, []);

  if (!api || !api.episode) return null;

  const lastUpdated = new Date(api.lastUpdated).getTime();
  const lastUpdatedSeconds = Math.max(0, Math.floor((now.getTime() - lastUpdated) / 1000));

  return {
    number: api.episode.number,
    title: api.episode.title,
    airDate: api.episode.airDate,
    dayOfWeek: api.episode.dayOfWeek,
    thumbnailUrl: api.episode.thumbnailUrl,
    youtubeVideoId: api.episode.youtubeVideoId,
    streakCount: api.streak?.weekdayCount ?? null,
    lastUpdatedSeconds,
  };
}

// Format the air date for human display: "Thursday, May 14, 2026" → "Thu · May 14"
export function formatEpisodeDate(airDate: string | null, dayOfWeek: string | null): string {
  if (!airDate) return "";
  try {
    const d = new Date(`${airDate}T12:00:00Z`);
    const monthDay = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "America/New_York",
    });
    if (!dayOfWeek) return monthDay;
    return `${dayOfWeek.slice(0, 3)} · ${monthDay}`;
  } catch {
    return airDate;
  }
}
