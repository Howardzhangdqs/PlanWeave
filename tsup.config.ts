import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/cli.ts'],
  format: ['esm'],
  target: 'node20',
  splitting: false,
  sourcemap: true,
  clean: true,
  dts: false,
  banner: {
    js: '#!/usr/bin/env node',
  },
  external: [
    'hono',
    'hono/node-server',
    'hono/bun',
    '@hono/node-server/serve-static',
    '@hono/node-ws',
    'chokidar',
    'commander',
    'diff',
    'marked',
    'ws',
  ],
})
