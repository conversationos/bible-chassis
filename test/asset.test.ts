/**
 * Tests for `asset()` — static-asset path resolution.
 *
 * Pins the contract: config.domain.buildArtifact wins over env var;
 * absolute / data / protocol-relative URLs pass through; falsy inputs
 * return the empty string.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { asset, resolvePrefix } from '../src/lib/asset.js'
import type { CustomerConfig } from '../src/types/customer-config.js'

const baseConfig: CustomerConfig = {
  slug: 'mornings-in-the-lab',
  currentEdition: '1.5.1',
  brand: {
    name: 'Mornings in the Lab',
    fullTitle: 'Mornings in the Lab',
    tagline: '...',
    primaryColor: '#ffd400',
    colophon: '...',
  },
  domain: {
    canonical: 'https://mornings.live',
  },
  signing: { repo: 'x/y' },
  live: { slug: 'x' },
}

describe('asset()', () => {
  let originalEnv: string | undefined

  beforeEach(() => {
    originalEnv = process.env.NEXT_PUBLIC_ASSET_PREFIX
    delete process.env.NEXT_PUBLIC_ASSET_PREFIX
  })

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_PUBLIC_ASSET_PREFIX
    } else {
      process.env.NEXT_PUBLIC_ASSET_PREFIX = originalEnv
    }
  })

  it('returns "" for empty/falsy inputs', () => {
    expect(asset(baseConfig, undefined)).toBe('')
    expect(asset(baseConfig, null)).toBe('')
    expect(asset(baseConfig, '')).toBe('')
  })

  it('passes through absolute http(s) URLs', () => {
    expect(asset(baseConfig, 'https://example.com/x.jpg')).toBe(
      'https://example.com/x.jpg',
    )
    expect(asset(baseConfig, 'http://example.com/x.jpg')).toBe(
      'http://example.com/x.jpg',
    )
  })

  it('passes through data: URLs', () => {
    expect(asset(baseConfig, 'data:image/png;base64,AAAA')).toBe(
      'data:image/png;base64,AAAA',
    )
  })

  it('passes through protocol-relative URLs', () => {
    expect(asset(baseConfig, '//cdn.example.com/x.jpg')).toBe(
      '//cdn.example.com/x.jpg',
    )
  })

  it('returns the path unchanged when no prefix is configured', () => {
    expect(asset(baseConfig, '/show/keith.jpg')).toBe('/show/keith.jpg')
  })

  it('prepends config.domain.buildArtifact when set', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        ...baseConfig.domain,
        buildArtifact: 'https://mitl-bible.vercel.app',
      },
    }
    expect(asset(config, '/show/keith.jpg')).toBe(
      'https://mitl-bible.vercel.app/show/keith.jpg',
    )
  })

  it('strips trailing slashes from the build artifact', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        ...baseConfig.domain,
        buildArtifact: 'https://mitl-bible.vercel.app///',
      },
    }
    expect(asset(config, '/show/keith.jpg')).toBe(
      'https://mitl-bible.vercel.app/show/keith.jpg',
    )
  })

  it('adds a leading slash when missing', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        ...baseConfig.domain,
        buildArtifact: 'https://mitl-bible.vercel.app',
      },
    }
    expect(asset(config, 'show/keith.jpg')).toBe(
      'https://mitl-bible.vercel.app/show/keith.jpg',
    )
  })

  it('falls back to NEXT_PUBLIC_ASSET_PREFIX when config.buildArtifact is unset', () => {
    process.env.NEXT_PUBLIC_ASSET_PREFIX = 'https://fallback.example.com'
    expect(asset(baseConfig, '/show/keith.jpg')).toBe(
      'https://fallback.example.com/show/keith.jpg',
    )
  })

  it('config.buildArtifact wins over NEXT_PUBLIC_ASSET_PREFIX', () => {
    process.env.NEXT_PUBLIC_ASSET_PREFIX = 'https://env.example.com'
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        ...baseConfig.domain,
        buildArtifact: 'https://config.example.com',
      },
    }
    expect(asset(config, '/show/keith.jpg')).toBe(
      'https://config.example.com/show/keith.jpg',
    )
  })
})

describe('resolvePrefix()', () => {
  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_ASSET_PREFIX
  })

  it('returns "" when neither config.buildArtifact nor env is set', () => {
    expect(resolvePrefix(baseConfig)).toBe('')
  })

  it('returns config.buildArtifact (normalized) when set', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      domain: {
        ...baseConfig.domain,
        buildArtifact: 'https://example.com/',
      },
    }
    expect(resolvePrefix(config)).toBe('https://example.com')
  })

  it('returns env var (normalized) when config is unset and env is set', () => {
    process.env.NEXT_PUBLIC_ASSET_PREFIX = 'https://env.example.com/'
    expect(resolvePrefix(baseConfig)).toBe('https://env.example.com')
  })
})
