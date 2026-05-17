/**
 * Tests for `canonicalUrl` and `canonicalRoot`.
 *
 * Pins the contract: the customer's `config.domain.canonical` is the
 * single source of truth for canonical URL composition. No env-var
 * influence; no implicit trailing-slash dependence.
 */

import { describe, expect, it } from 'vitest'

import {
  canonicalRoot,
  canonicalUrl,
  seoCanonicalRoot,
  seoCanonicalUrl,
} from '../src/lib/canonical.js'
import type { CustomerConfig } from '../src/types/customer-config.js'

const baseConfig: CustomerConfig = {
  slug: 'mornings-in-the-lab',
  currentEdition: '1.5.1',
  brand: {
    name: 'Mornings in the Lab',
    fullTitle: 'Mornings in the Lab with Keith, Jon & Friends',
    tagline: 'Daily live morning show.',
    primaryColor: '#ffd400',
    colophon: 'Edited by Keith. Published with ConversationOS.',
  },
  domain: {
    canonical: 'https://mornings.live',
  },
  signing: {
    repo: 'morningsinthelab/mornings-live',
    workflow: 'sign-issue.yml',
  },
  live: {
    apiBase: 'https://app.conversationos.live',
    slug: 'mornings-in-the-lab',
  },
}

describe('canonicalUrl', () => {
  it('returns the canonical root for "/" path', () => {
    expect(canonicalUrl(baseConfig, '/')).toBe('https://mornings.live')
  })

  it('returns the canonical root for empty string', () => {
    expect(canonicalUrl(baseConfig, '')).toBe('https://mornings.live')
  })

  it('prepends the canonical root for relative paths', () => {
    expect(canonicalUrl(baseConfig, '/edition/1.5.1')).toBe(
      'https://mornings.live/edition/1.5.1',
    )
  })

  it('adds a leading slash when missing', () => {
    expect(canonicalUrl(baseConfig, 'edition/1.5.1')).toBe(
      'https://mornings.live/edition/1.5.1',
    )
  })

  it('strips trailing slashes from the configured canonical', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: { canonical: 'https://mornings.live/' },
    }
    expect(canonicalUrl(config, '/integrity')).toBe(
      'https://mornings.live/integrity',
    )
  })

  it('passes through absolute http/https URLs untouched', () => {
    expect(canonicalUrl(baseConfig, 'https://example.com/x')).toBe(
      'https://example.com/x',
    )
    expect(canonicalUrl(baseConfig, 'http://example.com/x')).toBe(
      'http://example.com/x',
    )
  })

  it('respects per-customer canonical domains', () => {
    const wttConfig: CustomerConfig = {
      ...baseConfig,
      slug: 'what-the-truck-live',
      domain: { canonical: 'https://bible.whatthetruck.live' },
    }
    expect(canonicalUrl(wttConfig, '/edition/1.0.0')).toBe(
      'https://bible.whatthetruck.live/edition/1.0.0',
    )
  })
})

describe('canonicalRoot', () => {
  it('returns the normalized canonical root', () => {
    expect(canonicalRoot(baseConfig)).toBe('https://mornings.live')
  })

  it('strips trailing slashes', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: { canonical: 'https://mornings.live///' },
    }
    expect(canonicalRoot(config)).toBe('https://mornings.live')
  })

  it('ignores seoCanonical when present (canonicalRoot is human-facing)', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible',
      },
    }
    expect(canonicalRoot(config)).toBe('https://mornings.live')
  })
})

describe('seoCanonicalUrl', () => {
  it('falls back to canonical when seoCanonical is unset', () => {
    expect(seoCanonicalUrl(baseConfig, '/edition/1.5.1')).toBe(
      'https://mornings.live/edition/1.5.1',
    )
  })

  it('uses seoCanonical when set (dual-branded customer)', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible',
      },
    }
    expect(seoCanonicalUrl(config, '/edition/1.5.1')).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible/edition/1.5.1',
    )
  })

  it('returns the seoCanonical root for "/" path', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible',
      },
    }
    expect(seoCanonicalUrl(config, '/')).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible',
    )
    expect(seoCanonicalUrl(config, '')).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible',
    )
  })

  it('preserves the network mount prefix on nested paths', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible',
      },
    }
    expect(
      seoCanonicalUrl(config, '/edition/1.5.1/corrections'),
    ).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible/edition/1.5.1/corrections',
    )
    expect(seoCanonicalUrl(config, '/og/issue-1.4-cover.jpg')).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible/og/issue-1.4-cover.jpg',
    )
  })

  it('strips trailing slashes from seoCanonical', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible/',
      },
    }
    expect(seoCanonicalUrl(config, '/edition/1.5.1')).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible/edition/1.5.1',
    )
  })

  it('passes through absolute URLs untouched', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible',
      },
    }
    expect(seoCanonicalUrl(config, 'https://example.com/x')).toBe(
      'https://example.com/x',
    )
  })
})

describe('seoCanonicalRoot', () => {
  it('returns canonical when seoCanonical is unset', () => {
    expect(seoCanonicalRoot(baseConfig)).toBe('https://mornings.live')
  })

  it('returns seoCanonical when set', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        canonical: 'https://mornings.live',
        seoCanonical: 'https://mornings.network/shows/mornings-in-the-lab/bible',
      },
    }
    expect(seoCanonicalRoot(config)).toBe(
      'https://mornings.network/shows/mornings-in-the-lab/bible',
    )
  })
})
