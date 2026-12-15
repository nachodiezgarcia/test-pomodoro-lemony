import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    passWithNoTests: true,
    // Why: tokens.spec.ts reads tokens.css?raw; Vitest blanks CSS unless processed.
    css: true,
  },
});
