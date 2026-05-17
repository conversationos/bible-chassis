/**
 * Tests for `signEditionWorkflow` — the GitHub Actions signing
 * workflow generator.
 *
 * The workflow path becomes part of the Sigstore OIDC subject for
 * every signature this customer ever produces. Pinning the
 * deterministic generation here is the cheapest way to catch a
 * future chassis change that would silently shift identities.
 */

import { describe, expect, it } from 'vitest'

import { signEditionWorkflow } from '../src/build/sign-edition-workflow.js'
import type { CustomerConfig } from '../src/types/customer-config.js'

const BASE_CONFIG: CustomerConfig = {
  slug: 'what-the-truck-live',
  currentEdition: '1.0.0',
  brand: {
    name: 'What The Truck Live',
    fullTitle: 'What The Truck Live with Adam',
    tagline: 'A weekly live conversation.',
    primaryColor: '#ef4444',
    colophon: 'Edited by Adam.',
  },
  domain: { canonical: 'https://bible.whatthetruck.live' },
  signing: { repo: 'conversationos/what-the-truck-live-bible' },
  live: { slug: 'what-the-truck-live' },
}

describe('signEditionWorkflow', () => {
  it('writes to .github/workflows/sign-edition.yml by default', () => {
    const r = signEditionWorkflow(BASE_CONFIG)
    expect(r.path).toBe('.github/workflows/sign-edition.yml')
  })

  it('respects config.signing.workflow override (legacy MiTL "sign-issue.yml")', () => {
    const r = signEditionWorkflow({
      ...BASE_CONFIG,
      signing: {
        ...BASE_CONFIG.signing,
        workflow: 'sign-issue.yml',
      },
    })
    expect(r.path).toBe('.github/workflows/sign-issue.yml')
  })

  it('includes the customer brand name in the header', () => {
    const r = signEditionWorkflow(BASE_CONFIG)
    expect(r.yaml).toContain(
      'Cryptographic provenance for What The Truck Live editions',
    )
  })

  it('embeds the OIDC subject the workflow will sign with', () => {
    const r = signEditionWorkflow(BASE_CONFIG)
    expect(r.yaml).toContain(
      'https://github.com/conversationos/what-the-truck-live-bible/.github/workflows/sign-edition.yml@refs/heads/main',
    )
  })

  it('uses the configured branch (default main)', () => {
    const r = signEditionWorkflow({
      ...BASE_CONFIG,
      signing: { ...BASE_CONFIG.signing, branch: 'production' },
    })
    expect(r.yaml).toContain(
      'workflows/sign-edition.yml@refs/heads/production',
    )
    expect(r.yaml).toContain('branches: [production]')
    expect(r.yaml).toContain('git push origin HEAD:production')
  })

  it('uses the configured editionsDir (default data/editions)', () => {
    const r = signEditionWorkflow(BASE_CONFIG)
    expect(r.yaml).toContain('data/editions/*.json')
    expect(r.yaml).toContain('git add data/editions/*.sha256')
  })

  it('respects legacy editionsDir = "data/issues"', () => {
    const r = signEditionWorkflow({
      ...BASE_CONFIG,
      editionsDir: 'data/issues',
    })
    expect(r.yaml).toContain('data/issues/*.json')
    expect(r.yaml).toContain('git add data/issues/*.sha256')
  })

  it('uses "issue" terminology when on the legacy workflow name', () => {
    const r = signEditionWorkflow({
      ...BASE_CONFIG,
      signing: {
        ...BASE_CONFIG.signing,
        workflow: 'sign-issue.yml',
      },
    })
    expect(r.yaml).toContain('name: Sign issue')
    expect(r.yaml).toContain('chore(provenance): sign issues')
    expect(r.yaml).toContain('Issue version to sign')
  })

  it('uses "edition" terminology when on the default workflow name', () => {
    const r = signEditionWorkflow(BASE_CONFIG)
    expect(r.yaml).toContain('name: Sign edition')
    expect(r.yaml).toContain('chore(provenance): sign editions')
    expect(r.yaml).toContain('Edition version to sign')
  })

  it('is deterministic: same config produces same yaml', () => {
    const a = signEditionWorkflow(BASE_CONFIG)
    const b = signEditionWorkflow(BASE_CONFIG)
    expect(a.yaml).toBe(b.yaml)
  })

  it('includes the cosign installer and OpenTimestamps client pinned versions', () => {
    const r = signEditionWorkflow(BASE_CONFIG)
    expect(r.yaml).toContain('cosign-release: v2.4.1')
    expect(r.yaml).toContain('opentimestamps-client==0.7.2')
  })
})
