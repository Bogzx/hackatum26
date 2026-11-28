// Opt-in: one real call to the configured provider (npm run test:live). Not part of `npm run ci`.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/live/**/*.test.ts'],
    testTimeout: 60_000,
    silent: false,
  },
});
