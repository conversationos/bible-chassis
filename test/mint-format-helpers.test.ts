/**
 * Unit tests for the pure formatting helpers in the mint module.
 *
 * These pin the contract every chassis customer's Edition show-block
 * relies on:
 *   - airDays + liveStartTime → human-readable schedule string
 *   - 24h time → ET-formatted 12h
 *   - public URL → bare hostname (the "address" field)
 *   - host line → derived tagline
 *   - runtime variant (numeric or string) → "X min" / "X hr"
 *
 * MiTL-fixture-dependent roundtrip tests live in the customer repo
 * (morningsinthelab/mornings-live, or its renamed successor). These
 * tests are synthetic: same logic, no customer data dependency.
 */

import { describe, expect, it } from 'vitest'

import {
  deriveAddress,
  deriveRuntime,
  deriveTagline,
  formatSchedule,
  formatTimeET,
} from '../src/lib/mint/index.js'

describe('formatTimeET', () => {
  it('formats 24h → 12h with AM/PM and ET suffix', () => {
    expect(formatTimeET('08:00')).toBe('8:00 AM ET')
    expect(formatTimeET('13:30')).toBe('1:30 PM ET')
    expect(formatTimeET('00:00')).toBe('12:00 AM ET')
    expect(formatTimeET('12:00')).toBe('12:00 PM ET')
    expect(formatTimeET('23:59')).toBe('11:59 PM ET')
  })

  it('throws on malformed input', () => {
    expect(() => formatTimeET('8am')).toThrow(/bad time/)
    expect(() => formatTimeET('25:00')).toThrow(/hour out of range/)
  })
})

describe('formatSchedule', () => {
  it('collapses a contiguous M-F to an en-dash range', () => {
    expect(
      formatSchedule(
        ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        '08:00',
      ),
    ).toBe('Mon–Fri · 8:00 AM ET')
  })

  it('handles a single day', () => {
    expect(formatSchedule(['wednesday'], '10:00')).toBe(
      'Wed · 10:00 AM ET',
    )
  })

  it('handles non-contiguous days as comma-separated', () => {
    expect(formatSchedule(['monday', 'wednesday', 'friday'], '07:30')).toBe(
      'Mon, Wed, Fri · 7:30 AM ET',
    )
  })

  it('lowercases mixed-case input', () => {
    expect(formatSchedule(['Monday', 'TUESDAY'], '08:00')).toBe(
      'Mon–Tue · 8:00 AM ET',
    )
  })

  it('throws on unknown day', () => {
    expect(() => formatSchedule(['xenday'], '08:00')).toThrow(
      /unknown day/,
    )
  })

  it('throws on empty', () => {
    expect(() => formatSchedule([], '08:00')).toThrow(/empty/)
  })
})

describe('deriveAddress', () => {
  it('strips https://', () => {
    expect(deriveAddress('https://mornings.live')).toBe('mornings.live')
  })

  it('strips http://', () => {
    expect(deriveAddress('http://bible.example.com')).toBe(
      'bible.example.com',
    )
  })

  it('strips trailing slash', () => {
    expect(deriveAddress('https://mornings.live/')).toBe('mornings.live')
  })
})

describe('deriveTagline', () => {
  it('prefixes the host line with "with "', () => {
    expect(deriveTagline('Keith, Jon & Friends')).toBe(
      'with Keith, Jon & Friends',
    )
  })
})

describe('deriveRuntime', () => {
  it('emits "<N> minutes" for any numeric string', () => {
    expect(deriveRuntime('30')).toBe('30 minutes')
    expect(deriveRuntime('60')).toBe('60 minutes')
    expect(deriveRuntime('120')).toBe('120 minutes')
  })

  it('throws on undefined', () => {
    expect(() => deriveRuntime(undefined)).toThrow(/numeric string/)
  })

  it('throws on non-numeric string', () => {
    expect(() => deriveRuntime('two hours')).toThrow(/numeric string/)
  })
})
