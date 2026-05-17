/**
 * `ChassisEditionPage` — the chassis-rendered permalink route.
 *
 * Renders any Edition by version. Used for citation-stable
 * permalinks at `/edition/<version>`. Calls `notFound()` when the
 * version isn't present in the customer's editions directory.
 *
 * Customer repo wiring (app/edition/[version]/page.tsx, server component):
 *
 *   import {
 *     ChassisEditionPage,
 *     buildEditionStaticParams,
 *   } from '@conversationos/bible-chassis/pages'
 *   import { config } from '../../customer.config.js'
 *
 *   export function generateStaticParams() {
 *     return buildEditionStaticParams(config)
 *   }
 *
 *   export default async function Page({
 *     params,
 *   }: {
 *     params: Promise<{ version: string }>
 *   }) {
 *     const { version } = await params
 *     return <ChassisEditionPage config={config} version={version} />
 *   }
 *
 * The reason `generateStaticParams` is a separate exported helper
 * (rather than baked into the page component): Next.js requires
 * `generateStaticParams` to be exported from the route file itself,
 * not from a chassis component. We expose a helper customer pages
 * call directly.
 */

import * as React from 'react'

import { notFound } from 'next/navigation'

import { OperationalStrip } from '../components/OperationalStrip.js'
import { Reader } from '../components/Reader.js'
import {
  getAllEditionVersions,
  getEdition,
  loadEditions,
} from '../lib/edition-loader.js'
import { getEditionProvenance } from '../lib/integrity.js'
import type { CustomerConfig } from '../types/customer-config.js'

export interface ChassisEditionPageProps {
  config: CustomerConfig
  /** Edition version, e.g. "1.5.1". */
  version: string
  /** Optional cover image path for this Edition. */
  coverImagePath?: string
}

export function ChassisEditionPage({
  config,
  version,
  coverImagePath,
}: ChassisEditionPageProps): React.ReactElement {
  const editions = loadEditions(config)
  const ed = getEdition(editions, version)
  if (!ed) notFound()

  const provenance = getEditionProvenance(config, version)

  return (
    <>
      <OperationalStrip
        slug={config.live.slug}
        schedule={ed.show.schedule}
        apiBase={config.live.apiBase}
      />
      <Reader
        config={config}
        edition={ed}
        provenance={provenance}
        coverImagePath={coverImagePath}
      />
    </>
  )
}

/**
 * Build the static-params list for a customer's editions. Used by
 * customer route files in `generateStaticParams`. Pre-renders one
 * route per published Edition at build time.
 */
export function buildEditionStaticParams(
  config: CustomerConfig,
): Array<{ version: string }> {
  const editions = loadEditions(config)
  return getAllEditionVersions(editions).map((version) => ({ version }))
}
