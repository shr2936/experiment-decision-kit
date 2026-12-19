import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths so the built page works from any sub-folder (e.g. a portfolio site).
  base: './',
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
