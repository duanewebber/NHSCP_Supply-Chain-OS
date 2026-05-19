import { defineConfig } from 'vitest/config'
import path from 'path'

// NOTE: Test execution is currently blocked by a Node v25 / Vitest 4 / macOS ARM64
// incompatibility. Workers hang during initialisation regardless of pool mode.
// Tracked issue: https://github.com/vitest-dev/vitest/discussions — Vite cache
// rebuild after clearing node_modules/.vite makes the first run extremely slow.
//
// Workaround in progress:
//   1. 'node' environment avoids the jsdom-level hang seen previously
//   2. next/* aliases redirect real Next.js server packages (which hang on Node v25)
//      to plain stub files in __test-stubs__/
//   3. conditions override ensures ESM modules resolve to their CJS/node paths

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
    pool: 'forks',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
      // Alias Next.js server modules to plain stubs so the real packages
      // (which hang on Node v25 in a non-Next.js runtime) are never loaded.
      // Per-test vi.mock() calls override these stubs normally.
      'next/headers': path.resolve(__dirname, '__test-stubs__/next-headers.ts'),
      'next/navigation': path.resolve(__dirname, '__test-stubs__/next-navigation.ts'),
      'next/cache': path.resolve(__dirname, '__test-stubs__/next-cache.ts'),
    },
    conditions: ['require', 'node', 'default'],
  },
})
