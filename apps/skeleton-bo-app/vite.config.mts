/// <reference types='vitest' />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin';

const pkg = JSON.parse(
  readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), 'package.json'),
    'utf-8',
  ),
) as { version: string };

// As skeleton-app: CI passes the real release version via APP_VERSION, the local package.json
// version for dev builds. The sidebar shows it next to the environment badge, and it versions
// index.html's icon links (?v=…), so a new favicon reaches browsers that cached the last one.
const appVersion = process.env.APP_VERSION || pkg.version;

export default defineConfig(() => ({
  resolve: {
    tsconfigPaths: true,
  },
  root: import.meta.dirname,
  // VITE_CACHE_DIR: a second dev server of the same checkout (the isolated e2e stack) keeps its
  // dependency pre-bundles apart — sharing them makes each re-optimisation reload the other's pages.
  cacheDir:
    process.env.VITE_CACHE_DIR || '../../node_modules/.vite/apps/skeleton-bo-app',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  server: {
    port: 4400,
    host: 'localhost',
  },
  preview: {
    port: 4500,
    host: 'localhost',
  },
  plugins: [
    {
      name: 'html-app-version',
      transformIndexHtml(html) {
        return html.replace(/__APP_VERSION__/g, appVersion);
      },
    },
    react(),
    tailwindcss(),
    nxReadySignal(),
  ],
  build: {
    outDir: './dist',
    emptyOutDir: true,
    reportCompressedSize: true,
  },
  test: {
    name: '@skeleton/skeleton-bo-app',
    watch: false,
    globals: true,
    environment: 'jsdom',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
