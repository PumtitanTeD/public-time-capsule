import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Local-only project. Dev server, preview and the Playwright webServer all use
// port 5000 so this repository never collides with the other local projects.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5000,
    strictPort: true,
    host: '127.0.0.1',
  },
  preview: {
    port: 5000,
    strictPort: true,
    host: '127.0.0.1',
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1400,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**'],
    css: false,
    restoreMocks: true,
  },
})
