/**
 * CorrectionsList — the full rendered list of an Edition's corrections.
 *
 * Pure presentational. Used by the chassis's
 * `<ChassisCorrectionsPage>` route component (and any customer page
 * that wants to render corrections in a different layout).
 *
 * The Reader itself renders only a one-line banner above the masthead
 * pointing at the corrections route so the bible stays readable as
 * the corrections trail grows over time.
 *
 * TRUST CLASS
 *
 * Corrections are part of the canonical signed Edition artifact (they
 * live in the same JSON that gets hashed and signed). That is
 * intentional. Press citing "Edition 1.4.4 corrects the People
 * ordering" is citing a claim that itself carries cryptographic
 * provenance.
 */

import type { Correction } from '../types/edition.js'

export interface CorrectionsListProps {
  /** Corrections to render, in order. */
  corrections: Correction[]
  /** Display label of the parent Edition. Used in the SR-only anchor
   *  so screen-reader users can recover context if the list is shown
   *  out of context. e.g. "Edition 1.5.1". */
  editionLabel: string
}

export function CorrectionsList({
  corrections,
  editionLabel,
}: CorrectionsListProps) {
  return (
    <ol className="corrections__list">
      {corrections.map((c, i) => (
        <li key={i} className="corrections__item">
          <p className="corrections__field">
            <strong>{c.field}</strong> (Edition {c.correctsIssue}, corrected{' '}
            {c.correctedAt})
          </p>
          <p className="corrections__diff">
            <span className="corrections__from">
              Previously: &ldquo;{c.previousValue}&rdquo;
            </span>
            <span className="corrections__arrow" aria-hidden="true">
              {' → '}
            </span>
            <span className="corrections__to">
              Now: &ldquo;{c.correctedValue}&rdquo;
            </span>
          </p>
          <p className="corrections__note">{c.note}</p>
        </li>
      ))}
      {/* Hidden semantic anchor so screen readers can recover the
          Edition this list belongs to even when shown out of context. */}
      <li className="sr-only" aria-hidden="false">
        All corrections above belong to {editionLabel}.
      </li>
    </ol>
  )
}
