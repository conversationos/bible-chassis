/**
 * Tests for the integrity / provenance helpers.
 *
 * The interesting load-bearing logic to pin:
 *
 *   - `resolveSigningIdentity` correctly switches between previous and
 *     new repos across a handoff event (this is how the chassis
 *     verifies historical editions signed before a customer
 *     transitioned signing identity).
 *   - `shortDigest` matches the legacy MiTL format (12 prefix chars
 *     + ellipsis + last 4) so existing integrity-page output stays
 *     byte-identical.
 *
 * Provenance file-reading is not unit-tested here — it depends on
 * real on-disk Sigstore bundles and is exercised by the byte-identical
 * regression suite that runs against MiTL's signed history.
 */

import { describe, expect, it } from 'vitest'

import {
  resolveSigningIdentity,
  shortDigest,
} from '../src/lib/integrity.js'
import type { CustomerConfig } from '../src/types/customer-config.js'

const baseConfig: CustomerConfig = {
  slug: 'mornings-in-the-lab',
  currentEdition: '1.5.1',
  brand: {
    name: 'M',
    fullTitle: 'M',
    tagline: '.',
    primaryColor: '#000',
    colophon: '.',
  },
  domain: { canonical: 'https://x' },
  signing: { repo: 'conversationos/mornings-in-the-lab-bible' },
  live: { slug: 'x' },
}

describe('resolveSigningIdentity', () => {
  it('returns the configured repo with default workflow + branch', () => {
    const id = resolveSigningIdentity(baseConfig)
    expect(id.repo).toBe('conversationos/mornings-in-the-lab-bible')
    expect(id.workflow).toBe('sign-edition.yml')
    expect(id.branch).toBe('main')
    expect(id.subject).toBe(
      'https://github.com/conversationos/mornings-in-the-lab-bible/.github/workflows/sign-edition.yml@refs/heads/main',
    )
  })

  it('respects custom workflow + branch', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      signing: {
        repo: 'conversationos/x-bible',
        workflow: 'sign-issue.yml',
        branch: 'production',
      },
    }
    const id = resolveSigningIdentity(config)
    expect(id.workflow).toBe('sign-issue.yml')
    expect(id.branch).toBe('production')
    expect(id.subject).toBe(
      'https://github.com/conversationos/x-bible/.github/workflows/sign-issue.yml@refs/heads/production',
    )
  })

  it('handoff: returns NEW repo when no edition version specified', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      signing: {
        repo: 'conversationos/mornings-in-the-lab-bible',
        handoffEvents: [
          {
            date: '2026-06-15',
            previousRepo: 'morningsinthelab/mornings-live',
            newRepo: 'conversationos/mornings-in-the-lab-bible',
            lastEditionUnderPrevious: '1.5.1',
            note: 'Repo rename for chassis adoption.',
          },
        ],
      },
    }
    const id = resolveSigningIdentity(config)
    expect(id.repo).toBe('conversationos/mornings-in-the-lab-bible')
  })

  it('handoff: returns PREVIOUS repo for an edition <= boundary', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      signing: {
        repo: 'conversationos/mornings-in-the-lab-bible',
        handoffEvents: [
          {
            date: '2026-06-15',
            previousRepo: 'morningsinthelab/mornings-live',
            newRepo: 'conversationos/mornings-in-the-lab-bible',
            lastEditionUnderPrevious: '1.5.1',
            note: 'Repo rename for chassis adoption.',
          },
        ],
      },
    }
    // 1.4.3 was signed before the handoff: use previous repo.
    expect(resolveSigningIdentity(config, '1.4.3').repo).toBe(
      'morningsinthelab/mornings-live',
    )
    // 1.5.1 is the LAST edition under previous: still previous.
    expect(resolveSigningIdentity(config, '1.5.1').repo).toBe(
      'morningsinthelab/mornings-live',
    )
    // 1.5.2 is after the handoff: new repo.
    expect(resolveSigningIdentity(config, '1.5.2').repo).toBe(
      'conversationos/mornings-in-the-lab-bible',
    )
  })

  it('handoff: padding-aware version comparison', () => {
    const config: CustomerConfig = {
      ...baseConfig,
      signing: {
        repo: 'x/new',
        handoffEvents: [
          {
            date: '2026-06-15',
            previousRepo: 'x/old',
            newRepo: 'x/new',
            lastEditionUnderPrevious: '1.4',
            note: '.',
          },
        ],
      },
    }
    // "1.4" and "1.4.0" should compare as equal.
    expect(resolveSigningIdentity(config, '1.4.0').repo).toBe('x/old')
    expect(resolveSigningIdentity(config, '1.4').repo).toBe('x/old')
    expect(resolveSigningIdentity(config, '1.4.1').repo).toBe('x/new')
  })
})

describe('shortDigest', () => {
  it('renders em-dash for null', () => {
    expect(shortDigest(null)).toBe('—')
  })

  it('uses 12-char prefix + 4-char suffix by default', () => {
    const sha = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789'
    expect(shortDigest(sha)).toBe('abcdef012345…6789')
  })

  it('honors custom prefix length', () => {
    const sha = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789'
    expect(shortDigest(sha, 8)).toBe('abcdef01…6789')
  })
})
