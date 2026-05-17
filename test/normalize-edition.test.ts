/**
 * Tests for `normalizeEdition`.
 *
 * Pins the legacy/current Edition JSON shape tolerance the chassis
 * promises. The four shapes covered here are the four shapes that
 * appear in MiTL's signed history; any change to this function's
 * behavior risks breaking the byte-identical render of a previously
 * signed Edition.
 */

import { describe, expect, it } from 'vitest'
import {
  normalizeEdition,
  type EditionShow,
  type RawEdition,
} from '../src/types/edition.js'

const SHOW: EditionShow = {
  slug: 'mornings-in-the-lab',
  name: 'Mornings in the Lab',
  fullTitle: 'Mornings in the Lab with Keith, Jon & Friends',
  tagline: 'Daily live morning show for ambitious Gen X men.',
  established: 'March 11, 2024',
  city: 'Headingley, Manitoba',
  season: 'Season Three',
  schedule: 'M–F · 8:00am ET',
  runtime: '120 min',
  format: 'Live conversation',
  address: 'The Lab, Headingley MB',
}

const BASE: Pick<
  RawEdition,
  'show' | 'publishedAt' | 'lastRevised' | 'sections'
> = {
  show: SHOW,
  publishedAt: '2026-05-15T00:00:00Z',
  lastRevised: '2026-05-15',
  sections: [],
}

describe('normalizeEdition', () => {
  it('current shape — version in `edition`, label in `editionLabel`', () => {
    const result = normalizeEdition({
      ...BASE,
      edition: '1.5.1',
      editionLabel: 'Canonical Edition',
    })
    expect(result.edition).toBe('1.5.1')
    expect(result.editionLabel).toBe('Canonical Edition')
  })

  it('legacy shape — version in `issue`, label in `edition`', () => {
    const result = normalizeEdition({
      ...BASE,
      issue: '1.4.2',
      edition: 'Canonical Edition',
    } as RawEdition)
    expect(result.edition).toBe('1.4.2')
    expect(result.editionLabel).toBe('Canonical Edition')
  })

  it('legacy shape with no label falls back to default', () => {
    const result = normalizeEdition({
      ...BASE,
      issue: '1.4.0',
    } as RawEdition)
    expect(result.edition).toBe('1.4.0')
    expect(result.editionLabel).toBe('Canonical Edition')
  })

  it('current shape with no label falls back to default', () => {
    const result = normalizeEdition({
      ...BASE,
      edition: '1.5.0',
    })
    expect(result.edition).toBe('1.5.0')
    expect(result.editionLabel).toBe('Canonical Edition')
  })

  it('both fields version-shaped — `edition` wins as version', () => {
    // Hypothetical malformed input. The contract: prefer `edition`
    // when both look like versions.
    const result = normalizeEdition({
      ...BASE,
      edition: '1.5.1',
      issue: '1.4.3',
    } as RawEdition)
    expect(result.edition).toBe('1.5.1')
  })

  it('throws on missing version', () => {
    expect(() =>
      normalizeEdition({ ...BASE, edition: 'Canonical Edition' } as RawEdition),
    ).toThrow(/missing a version-shaped/)
  })

  it('throws when neither field is version-shaped', () => {
    expect(() => normalizeEdition({ ...BASE } as RawEdition)).toThrow(
      /missing a version-shaped/,
    )
  })

  it('passes through show, publishedAt, lastRevised, supersedes, corrections, sections', () => {
    const result = normalizeEdition({
      ...BASE,
      edition: '1.5.1',
      supersedes: '1.5.0',
      corrections: [
        {
          correctsIssue: '1.5.0',
          field: 'show.schedule',
          previousValue: 'M–F · 8:30am ET',
          correctedValue: 'M–F · 8:00am ET',
          note: 'Schedule corrected.',
          correctedAt: '2026-05-17',
        },
      ],
    })
    expect(result.show).toBe(SHOW)
    expect(result.publishedAt).toBe('2026-05-15T00:00:00Z')
    expect(result.lastRevised).toBe('2026-05-15')
    expect(result.supersedes).toBe('1.5.0')
    expect(result.corrections).toHaveLength(1)
    expect(result.sections).toEqual([])
  })
})
