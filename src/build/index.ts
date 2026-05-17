/**
 * Build-time helpers. Populated in Phase 5A lift step.
 *
 * Will include:
 *   - loadEditions(editionsDir)          — reads + normalizes every JSON
 *   - getCurrentEdition(config, editions) — selects by config.currentEdition
 *   - getProvenance(version, editionsDir) — reads .sha256/.sigstore/.ots siblings
 *   - syncPublicEditions(opts)            — bytes-copy script
 *   - nextConfigPreset(config)            — returns chassis-recommended next.config base
 *   - signEditionWorkflow(config)         — generates .github/workflows/sign-edition.yml
 *
 * Empty in 0.1.0 (types-only release).
 */

export {}
