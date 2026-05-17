/**
 * Tests for `syncPublicEditions` — the build-time bytes-mirror script.
 *
 * Pin: copies byte-exactly (no transformation); respects editionsDir
 * override; respects legacy publicIssuesPath; skips non-proof
 * siblings; creates the dest dir; throws when source dir is missing.
 *
 * Uses a real tmpdir + cwd swap so the script's `process.cwd()`
 * lookup hits the test fixture.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { syncPublicEditions } from '../src/build/sync-public-editions.js'
import type { CustomerConfig } from '../src/types/customer-config.js'

const BASE_CONFIG: CustomerConfig = {
  slug: 'what-the-truck-live',
  currentEdition: '1.0.0',
  brand: {
    name: 'WTT',
    fullTitle: 'WTT',
    tagline: '.',
    primaryColor: '#000',
    colophon: '.',
  },
  domain: { canonical: 'https://x' },
  signing: { repo: 'x/y' },
  live: { slug: 'x' },
}

describe('syncPublicEditions', () => {
  let workdir: string
  let originalCwd: string

  beforeEach(() => {
    workdir = mkdtempSync(join(tmpdir(), 'sync-pub-'))
    originalCwd = process.cwd()
    process.chdir(workdir)
  })

  afterEach(() => {
    process.chdir(originalCwd)
    rmSync(workdir, { recursive: true, force: true })
  })

  function seedEditions(editionsDir: string): void {
    mkdirSync(join(workdir, editionsDir), { recursive: true })
    writeFileSync(
      join(workdir, editionsDir, '1.0.0.json'),
      JSON.stringify({ edition: '1.0.0' }),
    )
    writeFileSync(
      join(workdir, editionsDir, '1.0.0.sha256'),
      'abc123  1.0.0.json\n',
    )
    writeFileSync(
      join(workdir, editionsDir, '1.0.0.sigstore'),
      '{"sigstore":"..."}',
    )
    writeFileSync(join(workdir, editionsDir, '1.0.0.ots'), 'OTS-PROOF')
    // Add a non-proof file to verify the skip logic.
    writeFileSync(join(workdir, editionsDir, 'README.md'), '# readme')
    // Add a subdirectory to verify the script doesn't recurse.
    mkdirSync(join(workdir, editionsDir, 'subdir'))
  }

  it('copies the four proof siblings to public/editions/ by default', () => {
    seedEditions('data/editions')
    const r = syncPublicEditions(BASE_CONFIG)
    expect(r.copied).toBe(4)
    expect(r.destDir).toBe(join(workdir, 'public/editions'))
    expect(existsSync(join(r.destDir, '1.0.0.json'))).toBe(true)
    expect(existsSync(join(r.destDir, '1.0.0.sha256'))).toBe(true)
    expect(existsSync(join(r.destDir, '1.0.0.sigstore'))).toBe(true)
    expect(existsSync(join(r.destDir, '1.0.0.ots'))).toBe(true)
  })

  it('skips non-proof files (README, subdirs)', () => {
    seedEditions('data/editions')
    const r = syncPublicEditions(BASE_CONFIG)
    expect(r.skipped).toBeGreaterThanOrEqual(2)
    expect(existsSync(join(r.destDir, 'README.md'))).toBe(false)
  })

  it('preserves bytes exactly (no normalization)', () => {
    seedEditions('data/editions')
    syncPublicEditions(BASE_CONFIG)
    const src = readFileSync(
      join(workdir, 'data/editions/1.0.0.json'),
      'utf8',
    )
    const dst = readFileSync(
      join(workdir, 'public/editions/1.0.0.json'),
      'utf8',
    )
    expect(dst).toBe(src)
  })

  it('respects config.editionsDir override', () => {
    seedEditions('data/issues')
    const r = syncPublicEditions({
      ...BASE_CONFIG,
      editionsDir: 'data/issues',
    })
    expect(r.sourceDir).toBe(join(workdir, 'data/issues'))
    expect(r.destDir).toBe(join(workdir, 'public/editions'))
    expect(r.copied).toBe(4)
  })

  it('writes to public/issues/ when config.legacy.publicIssuesPath is true', () => {
    seedEditions('data/issues')
    const r = syncPublicEditions({
      ...BASE_CONFIG,
      editionsDir: 'data/issues',
      legacy: { publicIssuesPath: true },
    })
    expect(r.destDir).toBe(join(workdir, 'public/issues'))
    expect(existsSync(join(r.destDir, '1.0.0.json'))).toBe(true)
  })

  it('throws when the source dir is missing', () => {
    expect(() => syncPublicEditions(BASE_CONFIG)).toThrow(
      /source directory does not exist/,
    )
  })

  it('creates the destination dir if it does not exist', () => {
    seedEditions('data/editions')
    expect(existsSync(join(workdir, 'public/editions'))).toBe(false)
    syncPublicEditions(BASE_CONFIG)
    expect(existsSync(join(workdir, 'public/editions'))).toBe(true)
  })
})


