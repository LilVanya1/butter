// Build an E2E test bundle with __CT_TEST_BRIDGE__ enabled into dist-e2e/, leaving release ChipTycoon.html clean.
import { execSync } from 'node:child_process';

execSync('npx vite build --outDir dist-e2e', {
  stdio: 'inherit',
  env: { ...process.env, CT_TEST_BRIDGE: '1' },
});
