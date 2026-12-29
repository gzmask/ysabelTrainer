import { defineConfig } from '@playwright/test'

const sites = [
  { name: 'phone', port: 4173, path: '/practice/', viewport: { width: 360, height: 760 } },
  { name: 'tablet', port: 4174, path: '/', viewport: { width: 820, height: 1024 } },
]

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  use: { browserName: 'chromium', hasTouch: true },
  projects: sites.map(({ name, port, path, viewport }) => ({
    name,
    use: { baseURL: `http://127.0.0.1:${port}${path}`, viewport },
  })),
  webServer: sites.map(({ port, path }) => ({
    command: `vite preview --host 127.0.0.1 --port ${port} --strictPort --bypass-lock --base ${path}`,
    url: `http://127.0.0.1:${port}${path}`,
  })),
})
