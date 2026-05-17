/**
 * `ChassisCorrectionsPage` — the chassis-rendered corrections route
 * for a specific Edition.
 *
 * Why this route exists
 *
 * Every customer using the chassis is a publisher of record for their
 * own show. Publishers of record have dedicated corrections sections
 * (NYT, The Atlantic, Washington Post). Inlining corrections at the
 * top of the bible doesn't scale; this route gives them a permanent
 * home of their own, citation-stable at
 * `/edition/<version>/corrections`.
 *
 * Trust class
 *
 * The corrections list IS canonical signed bible content. The
 * corrections live in the same JSON that gets hashed and signed, so
 * each Correction entry carries cryptographic provenance like the
 * rest of the Edition. Reading this page is reading signed publisher
 * policy.
 *
 * Customer repo wiring (app/edition/[version]/corrections/page.tsx):
 *
 *   import {
 *     ChassisCorrectionsPage,
 *     buildEditionStaticParams,
 *   } from '@conversationos/bible-chassis/pages'
 *   import { config } from '../../../customer.config.js'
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
 *     return <ChassisCorrectionsPage config={config} version={version} />
 *   }
 */

import * as React from 'react'

import { notFound } from 'next/navigation'

import { CorrectionsList } from '../components/CorrectionsList.js'
import { OperationalStrip } from '../components/OperationalStrip.js'
import { getEdition, loadEditions } from '../lib/edition-loader.js'
import type { CustomerConfig } from '../types/customer-config.js'

/** Bare hostname (no protocol, no trailing slash) for footer display. */
function hostFromCanonical(canonical: string): string {
  return canonical.replace(/^https?:\/\//, '').replace(/\/+$/, '')
}

export interface ChassisCorrectionsPageProps {
  config: CustomerConfig
  version: string
}

export function ChassisCorrectionsPage({
  config,
  version,
}: ChassisCorrectionsPageProps): React.ReactElement {
  const editions = loadEditions(config)
  const ed = getEdition(editions, version)
  if (!ed) notFound()

  const corrections = ed.corrections ?? []
  const hasCorrections = corrections.length > 0
  const editionLabel = `Edition ${version}`
  const canonicalHost = hostFromCanonical(config.domain.canonical)

  return (
    <>
      <OperationalStrip
        slug={config.live.slug}
        schedule={ed.show.schedule}
        apiBase={config.live.apiBase}
      />
      <main className="shell corrections-page">
        <header className="corrections-page__header">
          <p className="corrections-page__eyebrow">Corrections</p>
          <h1 className="corrections-page__title">
            {hasCorrections
              ? corrections.length === 1
                ? 'One correction in this edition'
                : `${corrections.length} corrections in this edition`
              : 'No corrections in this edition'}
          </h1>
          <p className="corrections-page__subtitle">
            Edition {ed.edition}{' '}
            <span aria-hidden="true">·</span>{' '}
            <a href={`/edition/${ed.edition}`}>read the edition</a>{' '}
            <span aria-hidden="true">·</span>{' '}
            <a href="/integrity">verification policy</a>
          </p>
        </header>

        {hasCorrections ? (
          <CorrectionsList
            corrections={[...corrections]}
            editionLabel={editionLabel}
          />
        ) : (
          <p className="corrections-page__empty">
            This edition introduced no corrections against prior editions.
            That is itself recorded in the cryptographically signed JSON
            for this edition.
          </p>
        )}

        <section className="corrections-page__policy">
          <h2>How corrections work</h2>
          <p>
            {config.brand.name} is a publisher of record for its own show.
            When a published edition contains a claim that turns out to be
            wrong — a misspelled name, a wrong date, a missing host, a
            duplicate entry — we do not edit the file in place. The
            previous edition stays in the archive at its permalink with
            its original cryptographic signature intact. A new edition is
            minted, carrying a Corrections array that names the change,
            quotes the previous and corrected values verbatim, dates the
            correction, and explains why.
          </p>
          <p>
            Each correction on this page is part of the same canonical
            JSON that defines the edition. The whole edition — its
            content, its corrections, its metadata — is signed by
            Sigstore and committed to the Rekor public transparency log.
            You can verify it independently. See the{' '}
            <a href="/integrity">verification policy</a>.
          </p>
        </section>

        <footer className="corrections-page__footer">
          <p>
            <a href={`/edition/${ed.edition}`}>← Edition {ed.edition}</a>
            <span aria-hidden="true"> · </span>
            <a href="/">{canonicalHost}</a>
          </p>
        </footer>
      </main>
    </>
  )
}
