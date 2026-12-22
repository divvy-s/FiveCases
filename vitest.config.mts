import { defineConfig } from 'vitest/config';

// Run the prepared backend as Node modules even under the UI's jsdom host.
// Vite would otherwise rewrite file URLs relative to the browser origin.
export default defineConfig({
  test: { server: { deps: { external: [/\/build\/encoder\//] } }, maxWorkers: 2 },
});
