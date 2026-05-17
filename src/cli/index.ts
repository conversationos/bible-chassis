#!/usr/bin/env node

/**
 * `bible-chassis` CLI.
 *
 * Will support, once Phase 5A lift completes:
 *
 *   bible-chassis init                — scaffold a new customer bible repo
 *   bible-chassis mint <version>      — drop a new Edition JSON in data/editions/
 *   bible-chassis sync-public         — copy data/editions/* to public/editions/*
 *   bible-chassis verify <version>    — run the Sigstore + OTS verifier locally
 *   bible-chassis vendor-on-exit      — inline the chassis source into the repo
 *
 * Empty in 0.1.0 (types-only release).
 */

console.error(
  'bible-chassis CLI not yet implemented in 0.1.0 (types-only release). ' +
    'Tracked for the 0.2.0 milestone.',
)
process.exit(1)
