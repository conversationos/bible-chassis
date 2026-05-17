/**
 * `@conversationos/bible-chassis` — entry point.
 *
 * Re-exports the chassis public API. Customer repos generally import
 * from the subpaths (`./components`, `./pages`, `./build`, `./types`)
 * rather than this root, but the root re-exports everything for
 * convenience and for tooling that doesn't follow subpath exports.
 */

export * from './types/index.js'
// Components, pages, build helpers, and CLI are re-exported once
// they land in subsequent Phase 5A PRs. They are intentionally NOT
// re-exported here yet because publishing an empty module surface
// is honest: 0.1.0 ships types only.
