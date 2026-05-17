/**
 * Public type exports for `@conversationos/bible-chassis`.
 *
 * This is the contract surface for customer repos. Anything exported
 * here is part of the chassis public API and follows semver. Anything
 * not exported here is internal — chassis code may use it but customer
 * repos should not import it directly.
 */

export type {
  BrandConfig,
  CustomerConfig,
  DomainConfig,
  IntegrityConfig,
  IntegrityDisclosure,
  LegacyConfig,
  LiveDataConfig,
  NetworkConfig,
  SigningConfig,
  SigningHandoffEvent,
} from './customer-config.js'

export type {
  CastMember,
  Correction,
  Edition,
  EditionShow,
  Milestone,
  PreviousName,
  PullQuote,
  RawEdition,
  RunningGag,
  Rules,
  Section,
  VocabEntry,
} from './edition.js'

export { normalizeEdition } from './edition.js'
