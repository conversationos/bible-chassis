/**
 * `mint` — pure, deterministic Show Page → Edition mapper.
 *
 * Same module called by:
 *   - The ConversationOS server-side `mint_edition` MCP tool (which
 *     duplicates this mapper in its own codebase for now — parity is
 *     pinned by tests in both places; eventually CoS imports this
 *     package directly).
 *   - A customer's local CLI workflow (e.g. via the `bible-chassis`
 *     CLI, once it lands).
 *
 * Both callers MUST produce byte-identical output for the same Show
 * Page input. This module is pure: no I/O, no clock, no network.
 */

export {
  composeSections,
  deriveAddress,
  deriveRuntime,
  deriveTagline,
  formatSchedule,
  formatTimeET,
  mintEdition,
  serializeEdition,
} from './show-page-to-edition.js'

export type {
  MintEditionArgs,
  MintOverrides,
  ShowPageInput,
} from './show-page-to-edition.js'
