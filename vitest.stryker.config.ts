import { defineConfig } from 'vitest/config';

// Fast deterministic subset for mutation testing (no UI, no long playthroughs).
export default defineConfig({
  test: {
    // same budget as vitest.config.ts: Stryker's perTest instrumentation plus 6 parallel runners makes the
    // few multi-year sims (e.g. foundry.test.ts spin-off, ~3 s plain) exceed vitest's 5 s default on CI
    testTimeout: 30000,
    include: ['tests/unit/**/*.test.ts', 'tests/deep/scenarios.test.ts'],
    exclude: ['tests/unit/probe.test.ts', 'tests/unit/sim.test.ts', 'tests/unit/i18n.test.ts', 'tests/unit/data.test.ts'],
  },
});
