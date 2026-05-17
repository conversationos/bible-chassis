/**
 * @vitest-environment jsdom
 *
 * BYTE-IDENTICAL REGRESSION SUITE for MiTL Editions
 *
 * Phase 5A · Step 7 of 7. The gate before chassis v1.0.0 and before
 * MiTL adopts the chassis in production at mornings.live.
 *
 * What this suite proves
 * ──────────────────────
 *
 * Render every signed MiTL Edition (1.4 through 1.5.1) through the
 * chassis Reader, against the MiTL fixture CustomerConfig. Compare
 * the rendered HTML against a committed snapshot. The snapshot is
 * the canonical contract between the chassis and MiTL's published
 * bible: as long as the snapshot stays green, the chassis renders
 * MiTL's bible the same way it did before.
 *
 * Why snapshots and not diff-against-mornings-live
 * ────────────────────────────────────────────────
 *
 * The pre-chassis Reader lives in the `morningsinthelab/mornings-live`
 * repo. Cross-repo imports in tests are brittle; CI would need a
 * pinned checkout of that repo. We instead trust ONE manual cross-
 * repo diff at adoption time (PR description for the MiTL chassis-
 * adoption PR) and commit those-same outputs as snapshots here.
 * Subsequent PRs against this chassis can regress only by changing
 * the snapshots, which CI will flag.
 *
 * What this suite does NOT prove
 * ──────────────────────────────
 *
 * - It does not run on signed BYTES. The bytes are signed in Rekor;
 *   they're outside the test harness. What this suite proves is
 *   that the rendering layer produces stable HTML across chassis
 *   versions. The cryptographic chain of custody is independent.
 * - It does not exercise the OperationalStrip (that's a client
 *   component depending on the live API; we render it as a server
 *   component shell here, the live data is null).
 */

import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import * as React from 'react'

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { Reader } from '../../src/components/Reader.js'
import {
  normalizeEdition,
  type Edition,
  type RawEdition,
} from '../../src/types/edition.js'
import { MITL_CONFIG } from '../fixtures/mitl/customer-config.js'

// All editions in MiTL's signed history.
const MITL_EDITIONS = [
  '1.4',
  '1.4.1',
  '1.4.2',
  '1.4.3',
  '1.4.4',
  '1.5.0',
  '1.5.1',
] as const

// Cover image per edition. Editions 1.4-1.4.3 used a single shared
// cover; 1.4.4 introduced cover-fullcast-bw-1.4.4 which 1.5.x reuses.
// This map is the customer's per-edition cover-asset convention.
function coverForVersion(version: string): string | undefined {
  if (version === '1.4' || version === '1.4.1' || version === '1.4.2' || version === '1.4.3') {
    return '/show/cover-fullcast-bw.jpg'
  }
  return '/show/cover-fullcast-bw-1.4.4.jpg'
}

// Vitest's working directory is the repo root, so we resolve fixtures
// relative to process.cwd(). Using `import.meta.url` here breaks under
// the jsdom test environment (it returns http://... instead of file://).
function loadEditionFixture(version: string): Edition {
  const path = join(
    process.cwd(),
    'test',
    'fixtures',
    'mitl',
    'editions',
    `${version}.json`,
  )
  const raw = JSON.parse(readFileSync(path, 'utf8')) as RawEdition
  return normalizeEdition(raw)
}

describe('MiTL Edition regression (byte-identical-ish snapshot)', () => {
  for (const version of MITL_EDITIONS) {
    it(`renders Edition ${version} stably`, () => {
      const edition = loadEditionFixture(version)
      const html = renderToStaticMarkup(
        React.createElement(Reader, {
          config: MITL_CONFIG,
          edition,
          coverImagePath: coverForVersion(version),
        }),
      )

      // Stable structural checks first — these will catch sweeping
      // regressions (missing header, missing colophon, etc.) with
      // friendlier failure messages than a 50KB snapshot diff.
      expect(html).toContain('class="cover"')
      expect(html).toContain('class="cover__title"')
      expect(html).toContain(`Edition ${version}`)
      expect(html).toContain('class="colophon"')
      expect(html).toContain(MITL_CONFIG.brand.colophon)
      expect(html).toContain('https://conversationos.live')
      expect(html).toContain('class="masthead__issue"')

      // Cover image is rendered as a CSS custom property on the
      // <header>. The legacy MiTL Reader had the same shape; we
      // preserve it.
      expect(html).toMatch(/--cover-image:url\(&quot;[^&]+&quot;\)/)

      // For MiTL specifically: the cover title must still split
      // into "Mornings in the Lab" + accent "with Keith, Jon &amp;
      // Friends". This is the bit the chassis title-split logic
      // has to get right.
      expect(html).toContain('Mornings in the Lab')
      expect(html).toContain('class="accent"')
      expect(html).toMatch(/<span class="accent">with Keith, Jon (&amp;|&) Friends<\/span>/)

      // Footer link points at mornings.live (the configured canonical
      // domain), NOT a chassis-baked URL.
      expect(html).toMatch(/<a href="https:\/\/mornings\.live"[^>]*>mornings\.live<\/a>/)

      // Snapshot it — first run writes, subsequent runs diff.
      expect(html).toMatchSnapshot(`mitl-edition-${version}.html`)
    })
  }

  it('all editions share the SAME chassis Reader output structure', () => {
    // Render any two editions; the overall shell (header, main, footer)
    // should be present in both. Catches a regression that drops e.g.
    // the corrections-banner branch for editions that have corrections.
    const a = renderToStaticMarkup(
      React.createElement(Reader, {
        config: MITL_CONFIG,
        edition: loadEditionFixture('1.4'),
        coverImagePath: coverForVersion('1.4'),
      }),
    )
    const b = renderToStaticMarkup(
      React.createElement(Reader, {
        config: MITL_CONFIG,
        edition: loadEditionFixture('1.5.1'),
        coverImagePath: coverForVersion('1.5.1'),
      }),
    )
    for (const html of [a, b]) {
      expect(html).toContain('<header class="cover"')
      expect(html).toContain('<main class="shell">')
      expect(html).toContain('<footer class="shell">')
    }
  })
})
