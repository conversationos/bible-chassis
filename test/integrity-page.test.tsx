/**
 * @vitest-environment jsdom
 *
 * Tests for `ChassisIntegrityPage` rendering behaviors added in v1.1.0:
 *
 *   - `config.legacy.verifierScriptName` overrides the script-filename
 *     citations (chassis-default "verify-edition.sh" -> customer-specific
 *     name, e.g. MiTL's "verify-issue.sh"). Must propagate everywhere
 *     the filename appears: the "save it as" note, the "Copy this to"
 *     note, the link target, and the link anchor text.
 *
 *   - `config.integrity.disclosures` renders one <section> per entry
 *     between the "Editions on the record" section and the "The
 *     verifier script" section. Body is rendered as HTML (so customers
 *     can include inline links and code).
 *
 *   - When neither is set, the page renders the chassis default
 *     ("verify-edition.sh", no disclosures) so single-host new
 *     customers don't pay for legacy concerns.
 */

import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import * as React from 'react'

import { ChassisIntegrityPage } from '../src/pages/ChassisIntegrityPage.js'
import type { CustomerConfig } from '../src/types/customer-config.js'

// Point editionsDir at the test fixtures so the integrity page can
// actually loadEditions during render. (The chassis loadEditions
// reads from `<process.cwd()>/<editionsDir>`; we use the fixture
// tree the regression suite already maintains.)
const BASE_CONFIG: CustomerConfig = {
  slug: 'mornings-in-the-lab',
  currentEdition: '1.5.1',
  editionsDir: 'test/fixtures/mitl/editions',
  brand: {
    name: 'Mornings in the Lab',
    fullTitle: 'Mornings in the Lab with Keith, Jon & Friends',
    tagline: 'Daily live morning show.',
    primaryColor: '#ffd400',
    colophon: 'Edited by Keith.',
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

const FAKE_VERIFIER_SCRIPT = '#!/bin/bash\necho verify\n'

describe('ChassisIntegrityPage — verifier script filename', () => {
  it('defaults to "verify-edition.sh" when no legacy override', () => {
    const { container } = render(
      <ChassisIntegrityPage
        config={BASE_CONFIG}
        verifierScript={FAKE_VERIFIER_SCRIPT}
      />,
    )
    const html = container.innerHTML
    expect(html).toContain('verify-edition.sh')
    expect(html).not.toContain('verify-issue.sh')
  })

  it('honors `legacy.verifierScriptName` everywhere the filename appears', () => {
    const config: CustomerConfig = {
      ...BASE_CONFIG,
      legacy: {
        publicIssuesPath: true,
        verifierScriptName: 'verify-issue.sh',
      },
    }
    const { container } = render(
      <ChassisIntegrityPage config={config} verifierScript={FAKE_VERIFIER_SCRIPT} />,
    )
    const html = container.innerHTML

    // Filename appears in:
    //   1. The "Verify in four commands" "Save it as ..." note
    //   2. The "bash <name> <version>" example
    //   3. The "Copy this to ..." note in "The verifier script" section
    //   4. The link href to scripts/<name> on GitHub
    //   5. The link anchor text "scripts/<name>"
    const occurrences = (html.match(/verify-issue\.sh/g) ?? []).length
    expect(occurrences).toBeGreaterThanOrEqual(5)
    expect(html).not.toContain('verify-edition.sh')

    // Link target points at the customer's repo at the legacy script path.
    expect(html).toContain(
      'href="https://github.com/morningsinthelab/mornings-live/blob/main/scripts/verify-issue.sh"',
    )
  })
})

describe('ChassisIntegrityPage — integrity disclosures', () => {
  it('renders zero disclosure sections when none configured', () => {
    const { container } = render(
      <ChassisIntegrityPage
        config={BASE_CONFIG}
        verifierScript={FAKE_VERIFIER_SCRIPT}
      />,
    )
    expect(container.querySelectorAll('.integrity__disclosure')).toHaveLength(0)
  })

  it('renders one <section> per disclosure entry, in order', () => {
    const config: CustomerConfig = {
      ...BASE_CONFIG,
      integrity: {
        disclosures: [
          {
            title: 'Backfill and honest dating',
            body: '<p>Editions 1.4 through 1.4.4 were minted retroactively.</p>',
          },
          {
            title: 'Second disclosure',
            body: '<p>A second entry to confirm ordering.</p>',
          },
        ],
      },
    }
    const { container } = render(
      <ChassisIntegrityPage config={config} verifierScript={FAKE_VERIFIER_SCRIPT} />,
    )
    const sections = container.querySelectorAll('.integrity__disclosure')
    expect(sections).toHaveLength(2)

    // Headings present and in declared order.
    const headings = Array.from(container.querySelectorAll('h2')).map(
      (h) => h.textContent,
    )
    const firstIdx = headings.indexOf('Backfill and honest dating')
    const secondIdx = headings.indexOf('Second disclosure')
    expect(firstIdx).toBeGreaterThan(-1)
    expect(secondIdx).toBeGreaterThan(firstIdx)
  })

  it('renders disclosure body as HTML (not escaped)', () => {
    const config: CustomerConfig = {
      ...BASE_CONFIG,
      integrity: {
        disclosures: [
          {
            title: 'Embedded link disclosure',
            body: '<p>See the <a href="/docs/PROVENANCE.md">policy</a> for details.</p>',
          },
        ],
      },
    }
    const { container } = render(
      <ChassisIntegrityPage config={config} verifierScript={FAKE_VERIFIER_SCRIPT} />,
    )
    const link = container.querySelector('.integrity__disclosure a')
    expect(link).not.toBeNull()
    expect(link?.getAttribute('href')).toBe('/docs/PROVENANCE.md')
    expect(link?.textContent).toBe('policy')
  })

  it('places disclosure sections after "Editions on the record" and before "The verifier script"', () => {
    const config: CustomerConfig = {
      ...BASE_CONFIG,
      integrity: {
        disclosures: [
          { title: 'Honest dating note', body: '<p>retro-mint disclosure</p>' },
        ],
      },
    }
    const { container } = render(
      <ChassisIntegrityPage config={config} verifierScript={FAKE_VERIFIER_SCRIPT} />,
    )
    const headings = Array.from(container.querySelectorAll('h2')).map(
      (h) => h.textContent ?? '',
    )
    const editionsIdx = headings.indexOf('Editions on the record')
    const disclosureIdx = headings.indexOf('Honest dating note')
    const verifierIdx = headings.indexOf('The verifier script')
    expect(editionsIdx).toBeGreaterThan(-1)
    expect(disclosureIdx).toBeGreaterThan(editionsIdx)
    expect(verifierIdx).toBeGreaterThan(disclosureIdx)
  })
})
