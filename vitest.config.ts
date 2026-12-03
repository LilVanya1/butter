import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/ui/**/*.test.tsx', 'tests/deep/**/*.test.ts'],
    setupFiles: ['tests/ui/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/sim/**/*.ts'],
      reporter: ['text-summary', 'json-summary'],
      // floor below the measured value (see TESTING.md); raise it when coverage grows, never lower it silently
      thresholds: { statements: 90, branches: 82, functions: 91, lines: 92 },
    },
  },
});
