import { defineConfig } from 'vitest/config';

// Fast deterministic subset for mutation testing (no UI, no long playthroughs).
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/deep/scenarios.test.ts'],
    exclude: ['tests/unit/probe.test.ts', 'tests/unit/sim.test.ts', 'tests/unit/i18n.test.ts', 'tests/unit/data.test.ts'],
  },
});
