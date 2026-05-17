/**
 * @vitest-environment jsdom
 *
 * Reader brand-parameterization tests.
 *
 * The legacy MiTL Reader hardcoded "Mornings in the Lab", "with Keith,
 * Jon & Friends", the tagline, the colophon, and the mornings.live
 * footer URL. The chassis pulls all of those from CustomerConfig.
 * These tests pin that wiring: render the Reader against a synthetic
 * customer config (NOT MiTL) and assert that:
 *
 *   - the show name + accent split comes from config.brand.fullTitle
 *   - the cover tagline comes from config.brand.tagline
 *   - the colophon body comes from config.brand.colophon
 *   - the footer link points at config.domain.canonical (host form)
 *
 * If any of these regress to MiTL-specific text we want CI to flag it.
 */

import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import * as React from 'react'

import { Reader } from '../src/components/Reader.js'
import type { CustomerConfig } from '../src/types/customer-config.js'
import type { Edition } from '../src/types/edition.js'

const SYNTHETIC_CONFIG: CustomerConfig = {
  slug: 'what-the-truck-live',
  currentEdition: '1.0.0',
  brand: {
    name: 'What The Truck Live',
    fullTitle: 'What The Truck Live with Adam House Sr.',
    tagline: 'A weekly live conversation about life on the road.',
    primaryColor: '#ef4444',
    colophon:
      'An edition of the What The Truck Live Show System of Record. Edited by Adam.',
  },
  domain: {
    canonical: 'https://bible.whatthetruck.live',
  },
  signing: {
    repo: 'conversationos/what-the-truck-live-bible',
  },
  live: {
    slug: 'what-the-truck-live',
  },
}

const SYNTHETIC_EDITION: Edition = {
  edition: '1.0.0',
  editionLabel: 'Canonical Edition',
  show: {
    slug: 'what-the-truck-live',
    name: 'What The Truck Live',
    fullTitle: 'What The Truck Live with Adam House Sr.',
    tagline: 'A weekly live conversation about life on the road.',
    established: 'November 2024',
    city: 'Calgary, Alberta',
    season: 'Season One',
    schedule: 'Wed · 10:00 AM ET',
    runtime: '60 minutes',
    format: 'Live conversation',
    address: 'bible.whatthetruck.live',
  },
  publishedAt: '2026-06-01T12:00:00Z',
  lastRevised: '2026-06-01',
  sections: [],
}

describe('Reader brand parameterization', () => {
  it('renders the show name + accent from config.brand.fullTitle', () => {
    const { container } = render(
      <Reader config={SYNTHETIC_CONFIG} edition={SYNTHETIC_EDITION} />,
    )
    const title = container.querySelector('.cover__title')
    expect(title?.textContent).toContain('What The Truck Live')
    expect(title?.textContent).toContain('with Adam House Sr.')

    // The accent span is the "with Hosts" part.
    const accent = container.querySelector('.cover__title .accent')
    expect(accent?.textContent).toBe('with Adam House Sr.')
  })

  it('renders the tagline from config.brand.tagline', () => {
    const { container } = render(
      <Reader config={SYNTHETIC_CONFIG} edition={SYNTHETIC_EDITION} />,
    )
    const tagline = container.querySelector('.cover__tagline')
    expect(tagline?.textContent).toBe(
      'A weekly live conversation about life on the road.',
    )
  })

  it('renders the colophon body from config.brand.colophon', () => {
    const { container } = render(
      <Reader config={SYNTHETIC_CONFIG} edition={SYNTHETIC_EDITION} />,
    )
    const colophon = container.querySelector('.colophon__body')
    expect(colophon?.textContent).toContain(
      'An edition of the What The Truck Live Show System of Record',
    )
    expect(colophon?.textContent).toContain('Edited by Adam')
  })

  it('renders the footer canonical link from config.domain.canonical', () => {
    const { container } = render(
      <Reader config={SYNTHETIC_CONFIG} edition={SYNTHETIC_EDITION} />,
    )
    const link = container.querySelector('.colophon__meta a')
    expect(link?.getAttribute('href')).toBe('https://bible.whatthetruck.live')
    expect(link?.textContent).toBe('bible.whatthetruck.live')
  })

  it('renders single-line title when fullTitle has no " with " separator', () => {
    const config: CustomerConfig = {
      ...SYNTHETIC_CONFIG,
      brand: { ...SYNTHETIC_CONFIG.brand, fullTitle: 'KindnessRising' },
    }
    const { container } = render(
      <Reader config={config} edition={SYNTHETIC_EDITION} />,
    )
    const title = container.querySelector('.cover__title')
    expect(title?.textContent?.trim()).toBe('KindnessRising')
    expect(container.querySelector('.cover__title .accent')).toBeNull()
  })

  it('omits the cover background image when coverImagePath is not supplied', () => {
    const { container } = render(
      <Reader config={SYNTHETIC_CONFIG} edition={SYNTHETIC_EDITION} />,
    )
    const cover = container.querySelector('.cover')
    expect(cover?.getAttribute('style')).toBeFalsy()
  })

  it('sets the cover background image when coverImagePath is supplied', () => {
    const { container } = render(
      <Reader
        config={SYNTHETIC_CONFIG}
        edition={SYNTHETIC_EDITION}
        coverImagePath="/show/cover-1.0.0.jpg"
      />,
    )
    const cover = container.querySelector('.cover')
    const style = cover?.getAttribute('style') ?? ''
    expect(style).toContain('cover-image')
    expect(style).toContain('/show/cover-1.0.0.jpg')
  })

  it('does NOT leak MiTL-specific copy when rendered against a non-MiTL config', () => {
    const { container } = render(
      <Reader config={SYNTHETIC_CONFIG} edition={SYNTHETIC_EDITION} />,
    )
    const html = container.innerHTML
    expect(html).not.toContain('Mornings in the Lab')
    expect(html).not.toContain('Keith')
    expect(html).not.toContain('Jon')
    expect(html).not.toContain('mornings.live')
  })
})
