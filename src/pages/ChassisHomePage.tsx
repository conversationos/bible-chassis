/**
 * `ChassisHomePage` — the chassis-rendered home route.
 *
 * Customer repo wiring (app/page.tsx, server component):
 *
 *   import { ChassisHomePage } from '@conversationos/bible-chassis/pages'
 *   import { config } from '../customer.config.js'
 *
 *   export default function Page() {
 *     return <ChassisHomePage config={config} />
 *   }
 *
 * Everything else — loading the editions directory, picking the
 * current edition, reading provenance, mounting the OperationalStrip,
 * rendering the Reader — happens here, parameterized by the
 * customer's config.
 *
 * The optional `coverImagePath` prop is passed through to the Reader.
 * Customers can pass a per-edition cover path; the chassis does not
 * compute the cover filename itself because the convention varies
 * (some customers prefer `/show/cover-<edition>.jpg`, others use a
 * single canonical cover image).
 */

import * as React from 'react'

import { OperationalStrip } from '../components/OperationalStrip.js'
import { Reader } from '../components/Reader.js'
import { getCurrentEdition, loadEditions } from '../lib/edition-loader.js'
import { getEditionProvenance } from '../lib/integrity.js'
import type { CustomerConfig } from '../types/customer-config.js'

export interface ChassisHomePageProps {
  config: CustomerConfig
  /** Optional cover image path for the current edition. */
  coverImagePath?: string
}

export function ChassisHomePage({
  config,
  coverImagePath,
}: ChassisHomePageProps): React.ReactElement {
  const editions = loadEditions(config)
  const current = getCurrentEdition(config, editions)
  const provenance = getEditionProvenance(config, current.edition)

  return (
    <>
      <OperationalStrip
        slug={config.live.slug}
        schedule={current.show.schedule}
        apiBase={config.live.apiBase}
      />
      <Reader
        config={config}
        edition={current}
        provenance={provenance}
        coverImagePath={coverImagePath}
      />
    </>
  )
}
