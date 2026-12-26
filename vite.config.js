// Build config: one self-contained dist/Cinder_Ring.html that runs from file://, plus test settings.
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [viteSingleFile({ outputFileName: 'Cinder_Ring.html' })],
  // The stylesheets ship as written, so the minifier cannot rewrite colours or merge rules.
  build: { cssMinify: false },
  test: { environment: 'node' },
});
