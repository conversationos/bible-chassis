import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: false,
    // Per-file environment: pure data tests run in node;
    // component render tests opt into jsdom via @vitest-environment.
    environment: 'node',
    include: ['test/**/*.test.ts', 'test/**/*.test.tsx', 'src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
